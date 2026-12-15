import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GeminiService } from './gemini.service';
import { OpenRouterService } from './openrouter.service';

export type AiProviderName = 'gemini' | 'openrouter';

interface TextProvider {
  readonly name: AiProviderName;
  isConfigured(): boolean;
  generateText(prompt: string): Promise<string>;
}

/**
 * Chooses the AI provider and falls back to the other one.
 *
 * - AI_PROVIDER=gemini (default) or openrouter picks the primary.
 * - If the primary has no API key, or its call fails (quota, timeout,
 *   provider error, empty response), the other provider is tried when
 *   its key is configured. This keeps AI summary/email working at a
 *   demo even if one free tier is exhausted.
 * - With no key at all, a graceful 503 is returned; if every configured
 *   provider fails, the last provider's graceful error is returned.
 * Keys stay server-side in .env and are never sent to the browser.
 */
@Injectable()
export class AiProviderService {
  private readonly logger = new Logger(AiProviderService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly gemini: GeminiService,
    private readonly openrouter: OpenRouterService,
  ) {}

  /** Primary first, then the fallback. Unknown values default to gemini. */
  private orderedProviders(): TextProvider[] {
    const gemini: TextProvider = {
      name: 'gemini',
      isConfigured: () => this.gemini.isConfigured(),
      generateText: (prompt) => this.gemini.generateText(prompt),
    };
    const openrouter: TextProvider = {
      name: 'openrouter',
      isConfigured: () => this.openrouter.isConfigured(),
      generateText: (prompt) => this.openrouter.generateText(prompt),
    };
    const primary = (this.config.get<string>('AI_PROVIDER') || 'gemini')
      .trim()
      .toLowerCase();
    return primary === 'openrouter'
      ? [openrouter, gemini]
      : [gemini, openrouter];
  }

  async generateText(prompt: string): Promise<string> {
    const configured = this.orderedProviders().filter((p) => p.isConfigured());
    if (configured.length === 0) {
      throw new ServiceUnavailableException(
        'AI features are not configured on the server (set GEMINI_API_KEY or OPENROUTER_API_KEY)',
      );
    }

    let lastError: unknown;
    for (const [index, provider] of configured.entries()) {
      try {
        return await provider.generateText(prompt);
      } catch (err) {
        lastError = err;
        const hasFallback = index < configured.length - 1;
        this.logger.warn(
          `AI provider ${provider.name} failed${hasFallback ? '; falling back to the other provider' : ''}`,
        );
        if (!hasFallback) throw err;
      }
    }
    // Unreachable: the loop either returns or rethrows the last error.
    throw lastError;
  }
}
