export interface SmartImageIssue {
  id:
    | 'noise'
    | 'blur'
    | 'low_light'
    | 'overexposed'
    | 'tilt'
    | 'bad_crop'
    | 'faded_colors'
    | 'dirty_bg'
    | 'unsharp_text';
  label: string;
  detail: string;
}

export interface SmartImageAnalysisReport {
  width: number;
  height: number;
  needsEnhancement: boolean;
  statusMessage: string;
  issues: SmartImageIssue[];
  appliedFixes: string[];
  originalDataUrl: string;
  enhancedDataUrl: string;
  metrics: {
    avgLuma: number;
    contrastSpan: number;
    sharpness: number;
    noiseLevel: number;
    estimatedTiltDeg: number;
    dirtyBgScore: number;
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر تحميل الصورة للتحليل'));
    img.src = src;
  });
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

/**
 * 100% browser-local canvas pixel diagnostics & image enhancement.
 * Never alters text, shapes, logos, names, or certificate data — improves visual quality only.
 */
export async function analyzeAndEnhanceImageLocally(
  imageDataUrl: string
): Promise<SmartImageAnalysisReport> {
  const img = await loadImageElement(imageDataUrl);
  const srcW = Math.max(1, img.naturalWidth || img.width || 600);
  const srcH = Math.max(1, img.naturalHeight || img.height || 400);

  // Cap processing dimensions for instant UI response while preserving clarity
  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = w;
  baseCanvas.height = h;
  const baseCtx = baseCanvas.getContext('2d', { willReadFrequently: true });
  if (!baseCtx) {
    throw new Error('تعذر تهيئة محرك معالجة الصور في المتصفح');
  }
  baseCtx.drawImage(img, 0, 0, w, h);

  const imgData = baseCtx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const totalPixels = w * h;

  // 1. Collect luminance histogram, saturation, noise & edge sharpness
  const hist = new Uint32Array(256);
  const lumaArr = new Float32Array(totalPixels);
  let lumaSum = 0;
  let satSum = 0;
  let opaqueCount = 0;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const a = data[i + 3];
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    lumaArr[p] = luma;
    if (a > 24) {
      opaqueCount++;
      lumaSum += luma;
      hist[Math.min(255, Math.max(0, Math.round(luma)))]++;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      if (maxC > 0) satSum += (maxC - minC) / maxC;
    }
  }

  const effectiveCount = Math.max(1, opaqueCount);
  const avgLuma = lumaSum / effectiveCount;
  const avgSat = satSum / effectiveCount;

  // 5th & 95th percentile contrast span
  let cum = 0;
  let p5 = 0;
  let p95 = 255;
  const target5 = effectiveCount * 0.05;
  const target95 = effectiveCount * 0.95;
  for (let v = 0; v < 256; v++) {
    cum += hist[v];
    if (cum >= target5 && p5 === 0) p5 = v;
    if (cum >= target95) {
      p95 = v;
      break;
    }
  }
  const contrastSpan = Math.max(1, p95 - p5);

  // Sample interior pixels for Laplacian sharpness & local noise
  let lapSum = 0;
  let noiseAccum = 0;
  let sampleCount = 0;
  let sumXX = 0;
  let sumXY = 0;
  let sumYY = 0;
  let brightBgPixels = 0;
  let midDirtyBgPixels = 0;

  const stride = Math.max(1, Math.floor(Math.min(w, h) / 220));
  for (let y = 2; y < h - 2; y += stride) {
    for (let x = 2; x < w - 2; x += stride) {
      const idx = y * w + x;
      if (data[idx * 4 + 3] < 30) continue;
      const c = lumaArr[idx];
      const up = lumaArr[idx - w];
      const dn = lumaArr[idx + w];
      const lf = lumaArr[idx - 1];
      const rt = lumaArr[idx + 1];

      const lap = Math.abs(4 * c - up - dn - lf - rt);
      lapSum += lap;

      // High-frequency isolated speckle noise estimate
      const avg4 = (up + dn + lf + rt) * 0.25;
      const diff = Math.abs(c - avg4);
      if (diff > 10 && diff < 48) {
        noiseAccum += diff;
      }

      // Edge orientation tensor for tilt detection
      const gx = rt - lf;
      const gy = dn - up;
      if (gx * gx + gy * gy > 500) {
        sumXX += gx * gx;
        sumYY += gy * gy;
        sumXY += gx * gy;
      }

      if (c > 235) brightBgPixels++;
      else if (c > 195 && c <= 235) midDirtyBgPixels++;

      sampleCount++;
    }
  }

  const sharpness = lapSum / Math.max(1, sampleCount);
  const noiseLevel = noiseAccum / Math.max(1, sampleCount);
  const dirtyBgScore =
    midDirtyBgPixels / Math.max(1, brightBgPixels + midDirtyBgPixels);

  // Estimate dominant skew angle relative to horizontal/vertical axes (small angles -8..8 deg)
  let estimatedTiltDeg = 0;
  if (Math.abs(sumXX - sumYY) > 1000) {
    const thetaRad = 0.5 * Math.atan2(2 * sumXY, sumXX - sumYY);
    let deg = (thetaRad * 180) / Math.PI;
    // Normalize modulo 90 to [-45, 45]
    while (deg > 45) deg -= 90;
    while (deg < -45) deg += 90;
    if (Math.abs(deg) > 1.2 && Math.abs(deg) <= 8.5) {
      estimatedTiltDeg = Number(deg.toFixed(1));
    }
  }

  // Border whitespace / uneven crop margin detection (for non-transparent images)
  let topEmpty = 0;
  let bottomEmpty = 0;
  let leftEmpty = 0;
  let rightEmpty = 0;
  const isRowBlank = (y: number) => {
    let dark = 0;
    for (let x = 0; x < w; x += Math.max(1, Math.floor(w / 60))) {
      const idx = (y * w + x) * 4;
      if (data[idx + 3] > 20 && lumaArr[y * w + x] < 240) dark++;
    }
    return dark === 0;
  };
  const isColBlank = (x: number) => {
    let dark = 0;
    for (let y = 0; y < h; y += Math.max(1, Math.floor(h / 60))) {
      const idx = (y * w + x) * 4;
      if (data[idx + 3] > 20 && lumaArr[y * w + x] < 240) dark++;
    }
    return dark === 0;
  };
  while (topEmpty < Math.floor(h * 0.2) && isRowBlank(topEmpty)) topEmpty++;
  while (bottomEmpty < Math.floor(h * 0.2) && isRowBlank(h - 1 - bottomEmpty)) bottomEmpty++;
  while (leftEmpty < Math.floor(w * 0.2) && isColBlank(leftEmpty)) leftEmpty++;
  while (rightEmpty < Math.floor(w * 0.2) && isColBlank(w - 1 - rightEmpty)) rightEmpty++;

  const hasExcessMargin =
    topEmpty > h * 0.08 ||
    bottomEmpty > h * 0.08 ||
    leftEmpty > w * 0.08 ||
    rightEmpty > w * 0.08;

  // 2. Build detected issues list
  const issues: SmartImageIssue[] = [];
  if (avgLuma < 118) {
    issues.push({
      id: 'low_light',
      label: 'إضاءة ضعيفة',
      detail: 'مستوى السطوع منخفض نسبياً مما يقلل وضوح الخلفية والتفاصيل.',
    });
  } else if (avgLuma > 246 && contrastSpan < 95) {
    issues.push({
      id: 'overexposed',
      label: 'إضاءة قوية / بهتان عالي',
      detail: 'الإضاءة الزائدة أضعفت تفاصيل النص والشعارات.',
    });
  }
  if (contrastSpan < 145) {
    issues.push({
      id: 'faded_colors',
      label: 'ألوان باهتة وتباين منخفض',
      detail: 'نطاق الألوان والتباين أضيق من المعيار الاحترافي.',
    });
  }
  if (sharpness < 14) {
    issues.push({
      id: 'blur',
      label: 'ضبابية ونص غير واضح',
      detail: 'حواف الحروف والشعار تحتاج زيادة حدة لوضوح الطباعة.',
    });
  }
  if (noiseLevel > 4.2) {
    issues.push({
      id: 'noise',
      label: 'تشويش ونقاط ضوضاء',
      detail: 'وجود تشويش خفيف أو آثار ضغط JPG على الخلفية.',
    });
  }
  if (dirtyBgScore > 0.34 && avgLuma > 135 && avgSat < 0.22) {
    issues.push({
      id: 'dirty_bg',
      label: 'خلفية غير نظيفة',
      detail: 'الخلفية مائلة للرمادي/الاصفرار وتحتاج تصفية للبياض النقي.',
    });
  }
  if (Math.abs(estimatedTiltDeg) >= 1.3) {
    issues.push({
      id: 'tilt',
      label: `ميلان / انحراف (${estimatedTiltDeg}°)`,
      detail: 'تم رصد ميل طفيف في استقامة الإطار أو السطور.',
    });
  }
  if (hasExcessMargin) {
    issues.push({
      id: 'bad_crop',
      label: 'قص غير متوازن / هوامش زائدة',
      detail: 'توجد هوامش فارغة زائدة حول أطراف الصورة.',
    });
  }

  if (issues.length === 0) {
    return {
      width: srcW,
      height: srcH,
      needsEnhancement: false,
      statusMessage: 'الصورة سليمة ولا تحتاج تحسين',
      issues: [],
      appliedFixes: [],
      originalDataUrl: imageDataUrl,
      enhancedDataUrl: imageDataUrl,
      metrics: {
        avgLuma: Math.round(avgLuma),
        contrastSpan: Math.round(contrastSpan),
        sharpness: Number(sharpness.toFixed(1)),
        noiseLevel: Number(noiseLevel.toFixed(2)),
        estimatedTiltDeg,
        dirtyBgScore: Number(dirtyBgScore.toFixed(2)),
      },
    };
  }

  // 3. Apply non-destructive enhancement pipeline locally on Canvas
  const appliedFixes: string[] = [];

  // Step A: Deskew & Trim excess margins if detected
  const cropX = hasExcessMargin ? Math.max(0, leftEmpty - 8) : 0;
  const cropY = hasExcessMargin ? Math.max(0, topEmpty - 8) : 0;
  const cropW = hasExcessMargin
    ? Math.max(Math.round(w * 0.5), w - cropX - Math.max(0, rightEmpty - 8))
    : w;
  const cropH = hasExcessMargin
    ? Math.max(Math.round(h * 0.5), h - cropY - Math.max(0, bottomEmpty - 8))
    : h;

  const workCanvas = document.createElement('canvas');
  workCanvas.width = cropW;
  workCanvas.height = cropH;
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!workCtx) {
    throw new Error('تعذر إنشاء لوحة التحسين');
  }

  workCtx.fillStyle = '#FFFFFF';
  workCtx.fillRect(0, 0, cropW, cropH);

  if (Math.abs(estimatedTiltDeg) >= 1.3) {
    workCtx.save();
    workCtx.translate(cropW / 2, cropH / 2);
    workCtx.rotate((-estimatedTiltDeg * Math.PI) / 180);
    workCtx.drawImage(
      baseCanvas,
      cropX,
      cropY,
      cropW,
      cropH,
      -cropW / 2,
      -cropH / 2,
      cropW,
      cropH
    );
    workCtx.restore();
    appliedFixes.push(`تصحيح الميلان (${estimatedTiltDeg}°)`);
  } else {
    workCtx.drawImage(baseCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  }
  if (hasExcessMargin) {
    appliedFixes.push('قص الحواف الزائدة تلقائياً');
  }

  const outData = workCtx.getImageData(0, 0, cropW, cropH);
  const px = outData.data;
  const srcCopy = new Uint8ClampedArray(px);

  // Step B: Noise reduction (gentle edge-preserving smoothing only if noise detected)
  if (issues.some((i) => i.id === 'noise')) {
    for (let y = 1; y < cropH - 1; y++) {
      for (let x = 1; x < cropW - 1; x++) {
        const idx = (y * cropW + x) * 4;
        if (srcCopy[idx + 3] < 20) continue;
        for (let c = 0; c < 3; c++) {
          const center = srcCopy[idx + c];
          const n1 = srcCopy[idx - 4 + c];
          const n2 = srcCopy[idx + 4 + c];
          const n3 = srcCopy[idx - cropW * 4 + c];
          const n4 = srcCopy[idx + cropW * 4 + c];
          const avg = (n1 + n2 + n3 + n4) * 0.25;
          if (Math.abs(center - avg) > 12 && Math.abs(center - avg) < 42) {
            px[idx + c] = clampByte(center * 0.4 + avg * 0.6);
          }
        }
      }
    }
    appliedFixes.push('إزالة التشويش والضوضاء');
  }

  // Step C: Brightness, Contrast, Clean White Background & Color Vibrancy
  const doStretch = issues.some((i) =>
    ['low_light', 'overexposed', 'faded_colors', 'dirty_bg'].includes(i.id)
  );
  if (doStretch) {
    const lowCut = Math.max(0, p5 * 0.7);
    const highCut = Math.min(255, Math.max(lowCut + 80, p95 + (255 - p95) * 0.25));
    const stretchFactor = 255 / (highCut - lowCut);
    const lumaLift = avgLuma < 118 ? Math.min(28, (132 - avgLuma) * 0.45) : 0;
    const cleanBg = issues.some((i) => i.id === 'dirty_bg');
    const boostSat = issues.some((i) => i.id === 'faded_colors') ? 1.18 : 1.05;

    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 20) continue;
      let r = (px[i] - lowCut) * stretchFactor + lumaLift;
      let g = (px[i + 1] - lowCut) * stretchFactor + lumaLift;
      let b = (px[i + 2] - lowCut) * stretchFactor + lumaLift;

      // Whiten dull off-white backgrounds without eating colored logos or dark text
      if (cleanBg) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        if (lum > 205 && maxC - minC < 26) {
          r = r + (255 - r) * 0.78;
          g = g + (255 - g) * 0.78;
          b = b + (255 - b) * 0.78;
        }
      }

      // Subtle saturation boost preserving original hue
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * boostSat;
      g = gray + (g - gray) * boostSat;
      b = gray + (b - gray) * boostSat;

      px[i] = clampByte(r);
      px[i + 1] = clampByte(g);
      px[i + 2] = clampByte(b);
    }
    if (lumaLift > 0) appliedFixes.push('ضبط الإضاءة والسطوع');
    if (cleanBg) appliedFixes.push('تنظيف وتصفية الخلفية');
    appliedFixes.push('تحسين التباين وحيوية الألوان');
  }

  // Step D: Unsharp Mask for crisp text & sharp logo edges
  if (issues.some((i) => i.id === 'blur' || i.id === 'faded_colors')) {
    const preSharp = new Uint8ClampedArray(px);
    const amount = issues.some((i) => i.id === 'blur') ? 0.55 : 0.3;
    for (let y = 1; y < cropH - 1; y++) {
      for (let x = 1; x < cropW - 1; x++) {
        const idx = (y * cropW + x) * 4;
        if (preSharp[idx + 3] < 20) continue;
        for (let c = 0; c < 3; c++) {
          const val = preSharp[idx + c];
          const blurAvg =
            (preSharp[idx - 4 + c] +
              preSharp[idx + 4 + c] +
              preSharp[idx - cropW * 4 + c] +
              preSharp[idx + cropW * 4 + c]) *
            0.25;
          px[idx + c] = clampByte(val + (val - blurAvg) * amount);
        }
      }
    }
    appliedFixes.push('زيادة حدة النص والشعار');
  }

  workCtx.putImageData(outData, 0, 0);
  const preserveAlpha = imageDataUrl.startsWith('data:image/png') || imageDataUrl.includes('svg');
  const enhancedDataUrl = workCanvas.toDataURL(
    preserveAlpha ? 'image/png' : 'image/jpeg',
    0.93
  );

  return {
    width: cropW,
    height: cropH,
    needsEnhancement: true,
    statusMessage: `تم اكتشاف ${issues.length} ملاحظات جودة ومعالجتها تلقائياً دون تعديل أي نص أو محتوى`,
    issues,
    appliedFixes,
    originalDataUrl: imageDataUrl,
    enhancedDataUrl,
    metrics: {
      avgLuma: Math.round(avgLuma),
      contrastSpan: Math.round(contrastSpan),
      sharpness: Number(sharpness.toFixed(1)),
      noiseLevel: Number(noiseLevel.toFixed(2)),
      estimatedTiltDeg,
      dirtyBgScore: Number(dirtyBgScore.toFixed(2)),
    },
  };
}
