import { Component, ElementRef, effect, input, viewChild } from '@angular/core';
import QRCode from 'qrcode';

@Component({
  selector: 'app-qr',
  template: `<canvas #canvas></canvas>`,
})
export class Qr {
  readonly payload = input<string | null>(null);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    effect(() => {
      const node = this.canvas()?.nativeElement;
      const value = this.payload();
      if (!node || !value) return;
      void QRCode.toCanvas(node, value, {
        width: 220,
        margin: 1,
        color: { dark: '#1c1612', light: '#fffaf3' },
      });
    });
  }
}
