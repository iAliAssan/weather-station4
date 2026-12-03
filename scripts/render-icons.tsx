/**
 * Render every MainWeatherIcon variant to standalone SVG + PNG files
 * so the hand-crafted geometry can be visually verified.
 */
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { MainWeatherIcon } from "../src/components/weather/main-weather-icon";

const OUT = "/tmp/mwi";
mkdirSync(OUT, { recursive: true });

const KEYS = [
  "clear-day",
  "clear-night",
  "partly-day",
  "partly-night",
  "cloudy",
  "fog",
  "drizzle",
  "rain",
  "showers",
  "snow",
  "thunder",
] as const;

async function main() {
  for (const key of KEYS) {
    const svg = renderToStaticMarkup(
      <MainWeatherIcon
        iconKey={key}
        label={key}
        className="w-[220px] h-[170px]"
      />
    );
    // standalone: strip the Tailwind class, add xmlns
    const standalone = svg.replace(
      "<svg ",
      '<svg xmlns="http://www.w3.org/2000/svg" '
    );
    writeFileSync(`${OUT}/${key}.svg`, standalone);
    await sharp(Buffer.from(standalone))
      .resize(440)
      .png()
      .toFile(`${OUT}/${key}.png`);
    console.log("rendered", key);
  }
}

main();
