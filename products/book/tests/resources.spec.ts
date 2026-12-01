/**
 * book — 资源引用 图片/资产 (BK-DATA-022, 023, 024).
 */
import { localizedTitle } from '../../../shared/title';
import { existsSync } from 'node:fs';
import { resolve, dirname, sep } from 'node:path';
import { test, expect } from '../fixtures';
import { abs, readText, allMarkdown, walk, repoPath, parseImages, isInternalLink } from './helpers';

function relOf(file: string): string {
  return file.slice(abs('.').length + 1);
}

const IMAGE_EXT = /\.(png|jpe?g|gif|svg|webp|bmp|ico)$/i;

// BK-DATA-022
test(localizedTitle("【资源引用(图片/资产) / DATA】 BK-DATA-022 markdown 图片引用目标文件存在", "BK-DATA-022 markdown image references point at existing files"), () => {
  const missing: string[] = [];
  let refCount = 0;
  for (const file of allMarkdown()) {
    for (const img of parseImages(readText(relOf(file)))) {
      if (!isInternalLink(img.src)) continue;
      const path = img.src.split('#')[0];
      if (!path) continue;
      refCount++;
      if (!existsSync(resolve(dirname(file), decodeURIComponent(path)))) {
        missing.push(`${relOf(file)} -> ${img.src}`);
      }
    }
  }
  // repo currently references no local images; the assertion holds either way
  expect(missing).toEqual([]);
  expect(refCount).toBeGreaterThanOrEqual(0);
});

// BK-DATA-023
test(localizedTitle("【资源引用(图片/资产) / DATA】 BK-DATA-023 文档图片均有 Markdown 引用", "BK-DATA-023 all documentation images are referenced by Markdown"), () => {
  const readerAssets = abs('reader/public') + sep;
  const assets = walk(repoPath()).filter((file) => IMAGE_EXT.test(file) && !file.startsWith(readerAssets));
  const referenced = new Set<string>();
  for (const file of allMarkdown()) {
    for (const img of parseImages(readText(relOf(file)))) {
      if (!isInternalLink(img.src)) continue;
      const path = img.src.split('#')[0];
      if (!path) continue;
      referenced.add(resolve(dirname(file), decodeURIComponent(path)));
    }
  }
  const orphans = assets.filter((a) => !referenced.has(a));
  expect(orphans).toEqual([]);
});

// BK-DATA-024 — warning-level: image alt text should be non-empty
test(localizedTitle("【资源引用(图片/资产) / DATA】 BK-DATA-024 图片替代文本非空", "BK-DATA-024 image alt text is non-empty (accessibility)"), () => {
  const emptyAlt: string[] = [];
  for (const file of allMarkdown()) {
    for (const img of parseImages(readText(relOf(file)))) {
      if (img.alt.trim().length === 0) emptyAlt.push(`${relOf(file)} -> ${img.src}`);
    }
  }
  // no images exist yet, so this holds trivially; when images are added it enforces alt text
  expect(emptyAlt).toEqual([]);
});
