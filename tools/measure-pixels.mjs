// Color shares of a screenshot, counted on the pixels a visitor really sees.
export async function measurePixels(context, jpegBuffer) {
  const page = await context.newPage();
  const result = await page.evaluate(async base64 => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = Math.round(image.height * 200 / image.width);
    const context2d = canvas.getContext('2d', {willReadFrequently: true});
    context2d.drawImage(image, 0, 0, canvas.width, canvas.height);
    const {data} = context2d.getImageData(0, 0, canvas.width, canvas.height);
    const total = data.length / 4;
    const buckets = {};
    const count = {nearWhite: 0, nearBlack: 0, saturated: 0};
    let lightness = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      lightness += (max + min) / 2;
      if (min > 240) count.nearWhite++;
      if (max < 40) count.nearBlack++;
      if (max > 90 && (max - min) / max > 0.5) count.saturated++;
      const key = [r, g, b].map(value => Math.min(255, Math.round(value / 16) * 16)).join(',');
      buckets[key] = (buckets[key] || 0) + 1;
    }
    const share = value => Math.round(value / total * 100) / 100;
    return {
      nearWhite: share(count.nearWhite), nearBlack: share(count.nearBlack), saturated: share(count.saturated),
      meanLightness: Math.round(lightness / total / 255 * 100) / 100,
      topColors: Object.entries(buckets).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([rgb, n]) => ({rgb, share: share(n)}))
    };
  }, jpegBuffer.toString('base64'));
  await page.close();
  return result;
}
