import QRCode from 'qrcode';

export interface ShareCardOptions {
  title: string;
  subtitle: string;
  badgeText?: string;
  rows: Array<{ label: string; value: string; highlight?: boolean; negative?: boolean }>;
  footer?: string;
}

export async function generateResultsCardDataUrl(opts: ShareCardOptions): Promise<string> {
  const width = 960;
  const rowHeight = 82;
  const baseHeight = 365;
  const height = baseHeight + opts.rows.length * rowHeight;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Rich AMOLED velvet background
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0b221b');
  grad.addColorStop(0.5, '#030707');
  grad.addColorStop(1, '#180d22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient radial glows
  const g1 = ctx.createRadialGradient(140, 120, 20, 140, 120, 340);
  g1.addColorStop(0, 'rgba(232, 179, 57, 0.20)');
  g1.addColorStop(1, 'rgba(232, 179, 57, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, width, height);

  const g2 = ctx.createRadialGradient(width - 140, height - 100, 20, width - 140, height - 100, 360);
  g2.addColorStop(0, 'rgba(31, 169, 122, 0.20)');
  g2.addColorStop(1, 'rgba(31, 169, 122, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, width, height);

  // Subtle playing-card suit watermarks
  ctx.fillStyle = 'rgba(232, 179, 57, 0.06)';
  ctx.font = '700 96px serif';
  ctx.textAlign = 'center';
  ctx.fillText('♠', 120, 160);
  ctx.fillText('♦', width - 120, height - 110);
  ctx.fillStyle = 'rgba(217, 79, 104, 0.06)';
  ctx.fillText('♥', width - 150, 220);
  ctx.fillText('♣', 140, height - 130);

  // Royal gold border
  ctx.strokeStyle = 'rgba(232, 179, 57, 0.42)';
  ctx.lineWidth = 3;
  roundRect(ctx, 26, 26, width - 52, height - 52, 34);
  ctx.stroke();

  // Inner subtle hairline
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 38, 38, width - 76, height - 76, 26);
  ctx.stroke();

  // Header brand
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8b339';
  ctx.font = '800 30px Alexandria, IBM Plex Sans Arabic, sans-serif';
  ctx.fillText('👑 شِلّة بلس', width - 66, 94);

  if (opts.badgeText) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1fa97a';
    ctx.font = '700 22px IBM Plex Sans Arabic, sans-serif';
    ctx.fillText(opts.badgeText, 66, 92);
  }

  // Champion Spotlight Banner
  const champ = opts.rows[0];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3f5f6';
  ctx.font = '800 46px Alexandria, IBM Plex Sans Arabic, sans-serif';
  ctx.fillText(opts.title, width / 2, 162);

  ctx.fillStyle = '#9fa9b8';
  ctx.font = '500 23px IBM Plex Sans Arabic, sans-serif';
  ctx.fillText(opts.subtitle, width / 2, 200);

  if (champ) {
    ctx.fillStyle = 'rgba(232, 179, 57, 0.14)';
    roundRect(ctx, 130, 222, width - 260, 56, 28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 179, 57, 0.42)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 130, 222, width - 260, 56, 28);
    ctx.stroke();

    ctx.fillStyle = '#f4cb66';
    ctx.font = '800 25px Alexandria, IBM Plex Sans Arabic, sans-serif';
    ctx.fillText(`بطل الجلسة: ${champ.label.replace(/^#\d+\s*/, '')}  ·  ${champ.value}`, width / 2, 259);
  }

  // Podium Rows
  const medals = ['🥇', '🥈', '🥉', '4'];
  opts.rows.forEach((row, idx) => {
    const y = 302 + idx * rowHeight;
    ctx.fillStyle = row.highlight
      ? 'rgba(232, 179, 57, 0.17)'
      : 'rgba(255, 255, 255, 0.05)';
    roundRect(ctx, 64, y, width - 128, 66, 18);
    ctx.fill();
    if (row.highlight) {
      ctx.strokeStyle = 'rgba(232, 179, 57, 0.4)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, 64, y, width - 128, 66, 18);
      ctx.stroke();
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = row.highlight ? '#f8d77d' : '#ebedf0';
    ctx.font = `${row.highlight ? 800 : 600} 26px IBM Plex Sans Arabic, sans-serif`;
    const prefix = medals[idx] ? `${medals[idx]}  ` : '';
    ctx.fillText(`${prefix}${row.label.replace(/^#\d+\s*/, '')}`, width - 92, y + 42);

    ctx.textAlign = 'left';
    ctx.fillStyle = row.negative ? '#e26a80' : row.highlight ? '#f0c04e' : '#32c493';
    ctx.font = '700 30px IBM Plex Mono, monospace';
    ctx.fillText(row.value, 94, y + 44);
  });

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(159, 169, 184, 0.78)';
  ctx.font = '600 20px IBM Plex Sans Arabic, sans-serif';
  ctx.fillText(opts.footer || 'شِلّة بلس · جلسة ألعاب الورق الحديثة — جاهزة للمشاركة', width / 2, height - 48);

  return canvas.toDataURL('image/png');
}

export async function generateQrInviteCardDataUrl(params: {
  payload: string;
  squadName: string;
  squadCode: string;
  tableLabel: string;
}): Promise<string> {
  const width = 820;
  const height = 980;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0d1f1b');
  grad.addColorStop(1, '#091412');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(240, 192, 78, 0.4)';
  ctx.lineWidth = 3;
  roundRect(ctx, 28, 28, width - 56, height - 56, 36);
  ctx.stroke();

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0c04e';
  ctx.font = '800 42px Alexandria, IBM Plex Sans Arabic, sans-serif';
  ctx.fillText('شِلّة بلس', width / 2, 112);

  ctx.fillStyle = '#f2f6f4';
  ctx.font = '700 32px Alexandria, IBM Plex Sans Arabic, sans-serif';
  ctx.fillText(params.squadName || 'شلة السهرة', width / 2, 168);

  ctx.fillStyle = '#9db4ad';
  ctx.font = '500 24px IBM Plex Sans Arabic, sans-serif';
  ctx.fillText(`${params.tableLabel} · كود الغرفة: ${params.squadCode}`, width / 2, 212);

  // White QR container
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, (width - 520) / 2, 256, 520, 520, 28);
  ctx.fill();

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, params.payload, {
    width: 470,
    margin: 1,
    color: { dark: '#0a1412', light: '#ffffff' },
  });
  ctx.drawImage(qrCanvas, (width - 470) / 2, 281);

  ctx.fillStyle = '#a2b8b1';
  ctx.font = '500 22px IBM Plex Sans Arabic, sans-serif';
  ctx.fillText('امسح الكود من داخل تطبيق شِلّة بلس للانضمام فوراً', width / 2, 845);
  ctx.fillStyle = 'rgba(240, 192, 78, 0.85)';
  ctx.font = '600 20px IBM Plex Mono, monospace';
  ctx.fillText('SHILLA PLUS v17 · E2E ENCRYPTED SYNC', width / 2, 892);

  return canvas.toDataURL('image/png');
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
