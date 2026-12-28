import { describe, it, expect } from "vitest";
import {
  encodeQrMatrix,
  renderQrSvg,
  renderQrTerminal,
  renderAccessHtml,
} from "../../scripts/lib/generate-qr.mjs";

describe("Phase 19 Zero-Dependency Local QR Generator", () => {
  it("encodes LAN storefront URL cleanly into valid ISO-18004 QR matrix with finder and alignment patterns", () => {
    const url = "http://192.168.29.189:3000";
    const matrix = encodeQrMatrix(url);

    expect(matrix.version).toBeGreaterThanOrEqual(2);
    expect(matrix.size).toBe(matrix.version * 4 + 17);
    expect(matrix.modules.length).toBe(matrix.size);

    // Top-left finder pattern outer 7x7 border dark modules & center 3x3 dark block
    expect(matrix.modules[0][0]).toBe(true);
    expect(matrix.modules[0][6]).toBe(true);
    expect(matrix.modules[6][0]).toBe(true);
    expect(matrix.modules[1][1]).toBe(false);
    expect(matrix.modules[3][3]).toBe(true);

    // Top-right and bottom-left finders
    expect(matrix.modules[0][matrix.size - 1]).toBe(true);
    expect(matrix.modules[matrix.size - 1][0]).toBe(true);

    // Fixed dark module at (size - 8, 8)
    expect(matrix.modules[matrix.size - 8][8]).toBe(true);
  });

  it("renders crisp SVG, terminal Unicode blocks, and HTML poster without external assets", () => {
    const url = "http://192.168.1.50:3000";
    const matrix = encodeQrMatrix(url);
    const svg = renderQrSvg(matrix);
    const term = renderQrTerminal(matrix);
    const html = renderAccessHtml(
      url,
      "http://localhost:3000",
      "http://127.0.0.1:3001",
      svg,
    );

    expect(svg).toContain("<svg");
    expect(svg).toContain('fill="#141413"');
    expect(term).toContain("█");
    expect(html).toContain(url);
    expect(html).toContain("127.0.0.1:3001");
  });
});
