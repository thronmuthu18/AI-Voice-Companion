import https from "https";
import { env } from "../config/env";

export type WebSearchProviderName = "tavily" | "brave" | "serpapi";
export type WebSearchMode = "auto" | "on" | "off";

export interface WebSearchResult {
  title: string;
  url: string;
  domain: string;
  snippet: string;
  publishedDate?: string;
}

export interface WebSearchMetadata {
  used: boolean;
  mode: WebSearchMode;
  query?: string;
  provider?: WebSearchProviderName;
  status: "success" | "unavailable" | "no_results" | "error" | "disabled";
  errorCode?: string;
  error?: string;
  resultCount?: number;
}

export interface WebSearchResponse {
  results: WebSearchResult[];
  metadata: WebSearchMetadata;
}

interface HttpRequestResult {
  statusCode: number;
  body: string;
}

function makeHttpsJsonRequest(
  urlStr: string,
  options: {
    method: "GET" | "POST";
    headers?: Record<string, string>;
    body?: string;
    timeoutMs: number;
  }
): Promise<HttpRequestResult> {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(urlStr);

    const req = https.request(
      {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || 443,
        path: parsedUrl.pathname + parsedUrl.search,
        method: options.method,
        headers: {
          Accept: "application/json",
          ...(options.body ? { "Content-Length": Buffer.byteLength(options.body) } : {}),
          ...options.headers,
        },
        timeout: options.timeoutMs,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          resolve({
            statusCode: res.statusCode || 500,
            body: data,
          });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy();
      const timeoutErr: any = new Error("Web search request timed out");
      timeoutErr.code = "SEARCH_TIMEOUT";
      reject(timeoutErr);
    });

    req.on("error", (err) => {
      reject(err);
    });

    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

function sanitizeSourceUrl(rawUrl: string): { url: string; domain: string } | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    const domain = parsed.hostname.replace(/^www\./i, "");
    if (!domain) return null;
    return {
      url: parsed.toString(),
      domain,
    };
  } catch {
    return null;
  }
}

function cleanSnippet(text: string | undefined, maxLen = 450): string {
  if (!text) return "";
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLen) return normalized;
  return normalized.slice(0, maxLen - 3) + "...";
}

function deduplicateResults(rawResults: WebSearchResult[], limit = 6): WebSearchResult[] {
  const seen = new Set<string>();
  const deduped: WebSearchResult[] = [];

  for (const item of rawResults) {
    const key = item.url.replace(/\/$/, "").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= limit) break;
  }

  return deduped;
}

export class WebSearchService {
  /**
   * Resolves which configured search provider should be used.
   * Never exposes or logs API keys.
   */
  resolveProvider(): WebSearchProviderName | null {
    const preferred = env.WEB_SEARCH_PROVIDER;

    if (preferred === "tavily") {
      return env.TAVILY_API_KEY ? "tavily" : null;
    }
    if (preferred === "brave") {
      return env.BRAVE_SEARCH_API_KEY ? "brave" : null;
    }
    if (preferred === "serpapi") {
      return env.SERPAPI_API_KEY ? "serpapi" : null;
    }

    // Auto selection order: Tavily (purpose-built for LLM grounding) -> Brave -> SerpAPI
    if (env.TAVILY_API_KEY) return "tavily";
    if (env.BRAVE_SEARCH_API_KEY) return "brave";
    if (env.SERPAPI_API_KEY) return "serpapi";

    return null;
  }

  /**
   * Heuristic detector for automatic web search on queries requiring live/current external info.
   * Conservative enough to avoid searching on casual conversation or self-contained coding help.
   */
  needsWebSearch(message: string, hasAttachments = false): boolean {
    const trimmed = message.trim();
    if (!trimmed || trimmed.length < 8) return false;

    // Skip obvious conversational greetings or pure attachment queries
    const pureGreeting = /^(hi|hello|hey|vanakkam|bro|hi bro|good morning|good evening|thanks|thank you|ok|okay)[!.\s]*$/i;
    if (pureGreeting.test(trimmed)) return false;
    if (hasAttachments && /\b(this image|this file|this pdf|this document|summarize this|explain this|remove background)\b/i.test(trimmed)) {
      return false;
    }

    // Explicit web/search triggers
    if (/\b(search the web|search online|look up|google|web search|find online|latest news|breaking news)\b/i.test(trimmed)) {
      return true;
    }

    // Temporal / current-event / live-data triggers
    const currentInfoPattern =
      /\b(latest|newest|most recent|recent|currently|right now|today|yesterday|this week|this month|this year|2025|2026|2027|up[- ]to[- ]date|release notes|changelog|announcement|announced|launched|price of|stock price|weather|live score|standings|who won|current ceo|current president|current version|latest version|what happened)\b/i;

    if (currentInfoPattern.test(trimmed)) {
      return true;
    }

    // Questions asking about "what are the latest..." or "current status of..."
    if (/^(what|who|when|where|how much|is there)\b.*\b(news|developments|updates|release|version|trends|events|today|now)\b/i.test(trimmed)) {
      return true;
    }

    return false;
  }

  /**
   * Executes a real external search against the configured backend provider.
   */
  async search(query: string, mode: WebSearchMode = "on"): Promise<WebSearchResponse> {
    const cleanQuery = query.trim().slice(0, 400);
    if (!cleanQuery) {
      return {
        results: [],
        metadata: {
          used: false,
          mode,
          status: "error",
          errorCode: "EMPTY_QUERY",
          error: "Search query was empty.",
        },
      };
    }

    const provider = this.resolveProvider();
    if (!provider) {
      return {
        results: [],
        metadata: {
          used: false,
          mode,
          query: cleanQuery,
          status: "unavailable",
          errorCode: "API_KEY_MISSING",
          error: "Live web search is unavailable because no search provider API key is configured on the server.",
        },
      };
    }

    const timeoutMs = env.WEB_SEARCH_TIMEOUT_MS || 8000;

    try {
      let rawResults: WebSearchResult[] = [];

      if (provider === "tavily") {
        rawResults = await this.searchTavily(cleanQuery, timeoutMs);
      } else if (provider === "brave") {
        rawResults = await this.searchBrave(cleanQuery, timeoutMs);
      } else if (provider === "serpapi") {
        rawResults = await this.searchSerpAPI(cleanQuery, timeoutMs);
      }

      const results = deduplicateResults(rawResults, 6);

      if (results.length === 0) {
        return {
          results: [],
          metadata: {
            used: true,
            mode,
            query: cleanQuery,
            provider,
            status: "no_results",
            errorCode: "NO_RESULTS",
            error: "No relevant verified web results were found for this query.",
            resultCount: 0,
          },
        };
      }

      return {
        results,
        metadata: {
          used: true,
          mode,
          query: cleanQuery,
          provider,
          status: "success",
          resultCount: results.length,
        },
      };
    } catch (err: any) {
      const code = err.code || "PROVIDER_ERROR";
      let userError = "Live web search failed due to an upstream provider error.";
      if (code === "SEARCH_TIMEOUT") {
        userError = "Live web search timed out before results could be retrieved.";
      } else if (code === "SEARCH_RATE_LIMITED") {
        userError = "Web search rate limit exceeded. Please try again shortly.";
      } else if (code === "SEARCH_AUTH_ERROR") {
        userError = "Web search provider authentication failed. Check server API key configuration.";
      }

      console.error(`[WebSearchService] Provider "${provider}" failed (${code}):`, err.message);

      return {
        results: [],
        metadata: {
          used: false,
          mode,
          query: cleanQuery,
          provider,
          status: "error",
          errorCode: code,
          error: userError,
        },
      };
    }
  }

  private async searchTavily(query: string, timeoutMs: number): Promise<WebSearchResult[]> {
    const payload = JSON.stringify({
      api_key: env.TAVILY_API_KEY,
      query,
      search_depth: "basic",
      include_answer: false,
      include_raw_content: false,
      max_results: 6,
    });

    const res = await makeHttpsJsonRequest("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: payload,
      timeoutMs,
    });

    this.throwIfHttpError(res.statusCode);

    const parsed = JSON.parse(res.body);
    const items = Array.isArray(parsed.results) ? parsed.results : [];

    return items
      .map((item: any): WebSearchResult | null => {
        const sanitized = sanitizeSourceUrl(item.url);
        if (!sanitized) return null;
        return {
          title: cleanSnippet(item.title, 140) || sanitized.domain,
          url: sanitized.url,
          domain: sanitized.domain,
          snippet: cleanSnippet(item.content || item.snippet),
          publishedDate: typeof item.published_date === "string" ? item.published_date : undefined,
        };
      })
      .filter((item: WebSearchResult | null): item is WebSearchResult => item !== null);
  }

  private async searchBrave(query: string, timeoutMs: number): Promise<WebSearchResult[]> {
    const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=6`;

    const res = await makeHttpsJsonRequest(url, {
      method: "GET",
      headers: {
        "X-Subscription-Token": env.BRAVE_SEARCH_API_KEY,
      },
      timeoutMs,
    });

    this.throwIfHttpError(res.statusCode);

    const parsed = JSON.parse(res.body);
    const items = Array.isArray(parsed.web?.results) ? parsed.web.results : [];

    return items
      .map((item: any): WebSearchResult | null => {
        const sanitized = sanitizeSourceUrl(item.url);
        if (!sanitized) return null;
        return {
          title: cleanSnippet(item.title, 140) || sanitized.domain,
          url: sanitized.url,
          domain: sanitized.domain,
          snippet: cleanSnippet(item.description || item.extra_snippets?.[0]),
          publishedDate: typeof item.age === "string" ? item.age : undefined,
        };
      })
      .filter((item: WebSearchResult | null): item is WebSearchResult => item !== null);
  }

  private async searchSerpAPI(query: string, timeoutMs: number): Promise<WebSearchResult[]> {
    const url = `https://serpapi.com/search.json?engine=google&q=${encodeURIComponent(query)}&num=6&api_key=${encodeURIComponent(env.SERPAPI_API_KEY)}`;

    const res = await makeHttpsJsonRequest(url, {
      method: "GET",
      timeoutMs,
    });

    this.throwIfHttpError(res.statusCode);

    const parsed = JSON.parse(res.body);
    const items = Array.isArray(parsed.organic_results) ? parsed.organic_results : [];

    return items
      .map((item: any): WebSearchResult | null => {
        const sanitized = sanitizeSourceUrl(item.link);
        if (!sanitized) return null;
        return {
          title: cleanSnippet(item.title, 140) || sanitized.domain,
          url: sanitized.url,
          domain: sanitized.domain,
          snippet: cleanSnippet(item.snippet),
          publishedDate: typeof item.date === "string" ? item.date : undefined,
        };
      })
      .filter((item: WebSearchResult | null): item is WebSearchResult => item !== null);
  }

  private throwIfHttpError(statusCode: number): void {
    if (statusCode >= 200 && statusCode < 300) return;

    const err: any = new Error(`Search provider returned HTTP ${statusCode}`);
    if (statusCode === 429) {
      err.code = "SEARCH_RATE_LIMITED";
    } else if (statusCode === 401 || statusCode === 403) {
      err.code = "SEARCH_AUTH_ERROR";
    } else {
      err.code = "PROVIDER_UNAVAILABLE";
    }
    throw err;
  }

  /**
   * Formats retrieved web results into grounded context for Gemini.
   */
  buildSearchContextBlock(query: string, results: WebSearchResult[]): string {
    if (results.length === 0) return "";

    const formattedSources = results
      .map((r, idx) => {
        const num = idx + 1;
        const datePart = r.publishedDate ? ` (${r.publishedDate})` : "";
        return `[${num}] ${r.title}${datePart}\nDomain: ${r.domain}\nURL: ${r.url}\nExcerpt: ${r.snippet}`;
      })
      .join("\n\n");

    return (
      `[Live Web Search Results for: "${query}"]\n` +
      `Current UTC Date: ${new Date().toISOString().split("T")[0]}\n\n` +
      `${formattedSources}\n\n` +
      `Grounding Rules:\n` +
      `- Base your answer on the verified search results above.\n` +
      `- Cite supporting sources inline using bracketed numbers like [1], [2] right after the claims they support.\n` +
      `- Do NOT invent, guess, or fabricate URLs, dates, statistics, or sources that do not appear in the results above.\n` +
      `- If the retrieved results are incomplete for part of the question, state clearly what could not be confirmed from live results.`
    );
  }
}

export const webSearchService = new WebSearchService();
