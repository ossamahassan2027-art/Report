import { toJpeg, toPng } from 'html-to-image';
import type { Options } from 'html-to-image/lib/types';

let cachedFontEmbedCss: string | null = null;
let fontEmbedCssPromise: Promise<string> | null = null;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

async function inlineFontUrlsInCss(cssText: string, baseUrl: string): Promise<string> {
  const urlMatches = Array.from(cssText.matchAll(/url\((['"]?)([^)'"]+)\1\)/g));
  if (urlMatches.length === 0) return cssText;

  const uniqueUrls = Array.from(
    new Set(
      urlMatches
        .map((m) => m[2])
        .filter((u) => u && !u.startsWith('data:'))
    )
  );

  const replacementMap = new Map<string, string>();
  await Promise.all(
    uniqueUrls.map(async (rawUrl) => {
      try {
        const resolvedUrl = new URL(rawUrl, baseUrl).href;
        const res = await fetch(resolvedUrl, { mode: 'cors' });
        if (!res.ok) return;
        const blob = await res.blob();
        const dataUrl = await blobToDataUrl(blob);
        if (dataUrl) {
          replacementMap.set(rawUrl, dataUrl);
        }
      } catch {
        // Silently skip unreachable external font assets
      }
    })
  );

  let output = cssText;
  for (const [origUrl, dataUrl] of replacementMap.entries()) {
    output = output.split(origUrl).join(dataUrl);
  }
  return output;
}

/**
 * Safely collects embeddable @font-face CSS without triggering html-to-image's
 * cross-origin CSSStyleSheet.cssRules SecurityError console noise.
 */
export async function getSafeFontEmbedCss(): Promise<string> {
  if (cachedFontEmbedCss !== null) return cachedFontEmbedCss;
  if (fontEmbedCssPromise) return fontEmbedCssPromise;

  fontEmbedCssPromise = (async () => {
    const chunks: string[] = [];

    try {
      const sheets = Array.from(document.styleSheets || []);
      for (const sheet of sheets) {
        try {
          const rules = Array.from(sheet.cssRules || []);
          for (const rule of rules) {
            if (rule.type === CSSRule.FONT_FACE_RULE) {
              const baseHref = sheet.href || window.location.href;
              const inlined = await inlineFontUrlsInCss(rule.cssText, baseHref);
              chunks.push(inlined);
            }
          }
        } catch {
          // Cross-origin stylesheet without CORS readable rules; fetch below if external font link
        }
      }

      // Fetch any external Google Fonts stylesheet links cleanly via CORS fetch
      const fontLinks = Array.from(
        document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]')
      ).filter((link) => /fonts\.googleapis\.com/i.test(link.href));

      for (const link of fontLinks) {
        try {
          const res = await fetch(link.href, { mode: 'cors' });
          if (!res.ok) continue;
          const cssText = await res.text();
          if (cssText.trim()) {
            const inlined = await inlineFontUrlsInCss(cssText, link.href);
            chunks.push(inlined);
          }
        } catch {
          // Offline or blocked font fetch: safely fall back to system/loaded canvas fonts
        }
      }
    } catch {
      // Never block image export on font CSS collection
    }

    cachedFontEmbedCss = chunks.join('\n');
    return cachedFontEmbedCss;
  })();

  return fontEmbedCssPromise;
}

async function prepareSafeOptions(options?: Options): Promise<Options> {
  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
  } catch {
    // ignore
  }

  if (options?.fontEmbedCSS !== undefined || options?.skipFonts) {
    return options || {};
  }

  const fontEmbedCSS = await getSafeFontEmbedCss();
  return {
    ...(options || {}),
    fontEmbedCSS,
  };
}

export async function safeToPng(node: HTMLElement, options?: Options): Promise<string> {
  const safeOpts = await prepareSafeOptions(options);
  return toPng(node, safeOpts);
}

export async function safeToJpeg(node: HTMLElement, options?: Options): Promise<string> {
  const safeOpts = await prepareSafeOptions(options);
  return toJpeg(node, safeOpts);
}
