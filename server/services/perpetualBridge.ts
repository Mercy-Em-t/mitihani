export interface PerpetualBridgeOptions {
  roomUrl?: string;
  whatsappUrl?: string;
  whatsappToken?: string;
  floorGroup?: string;
  oversightGroup?: string;
  helpdeskGroup?: string;
  timeoutMs?: number;
}

export interface PerpetualOrderPayload {
  customerName: string;
  customerPhone: string;
  items: Array<{ name: string; qty: number; price: number }>;
  totalAmount: number;
  currency?: string;
  notes?: string;
}

export class PerpetualBridge {
  private readonly roomUrl: string;
  private readonly whatsappUrl: string;
  private readonly whatsappToken: string;
  private readonly floorGroup: string;
  private readonly oversightGroup: string;
  private readonly helpdeskGroup: string;
  private readonly timeoutMs: number;

  constructor(options: PerpetualBridgeOptions = {}) {
    this.roomUrl = (options.roomUrl ?? process.env.PERPETUAL_ROOM_URL ?? '')
      .trim()
      .replace(/\/+$/, '');
    this.whatsappUrl = (options.whatsappUrl ?? process.env.PERPETUAL_WHATSAPP_URL ?? '')
      .trim()
      .replace(/\/+$/, '');
    this.whatsappToken = (
      options.whatsappToken ??
      process.env.PERPETUAL_WHATSAPP_TOKEN ??
      ''
    ).trim();
    this.floorGroup =
      options.floorGroup ?? process.env.PERPETUAL_FLOOR_GROUP ?? 'perpetua';
    this.oversightGroup =
      options.oversightGroup ??
      process.env.PERPETUAL_OVERSIGHT_GROUP ??
      'Admin Oversight';
    this.helpdeskGroup =
      options.helpdeskGroup ??
      process.env.PERPETUAL_HELPDESK_GROUP ??
      'IT Helpdesk';
    this.timeoutMs = options.timeoutMs ?? 3500;
  }

  public isConfigured(): { room: boolean; whatsapp: boolean } {
    return {
      room: this.roomUrl.length > 0,
      whatsapp: this.whatsappUrl.length > 0,
    };
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.whatsappToken) {
      h.Authorization = `Bearer ${this.whatsappToken}`;
    }
    return h;
  }

  public async notifyWhatsAppGroup(
    tier: 'floor' | 'oversight' | 'helpdesk',
    message: string,
    meta?: Record<string, unknown>
  ): Promise<boolean> {
    if (!this.whatsappUrl) return false;
    const group =
      tier === 'oversight'
        ? this.oversightGroup
        : tier === 'helpdesk'
          ? this.helpdeskGroup
          : this.floorGroup;

    try {
      const resp = await fetch(`${this.whatsappUrl}/api/notify-group`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ group, tier, message, source: 'mtihani', meta }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }

  public async sendDirectWhatsApp(
    phone: string,
    message: string
  ): Promise<boolean> {
    const cleanPhone = phone.trim();
    if (!this.whatsappUrl || !cleanPhone) return false;

    try {
      const resp = await fetch(`${this.whatsappUrl}/api/send-message`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ phone: cleanPhone, message, source: 'mtihani' }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }

  public async emitOrderWebhook(order: PerpetualOrderPayload): Promise<boolean> {
    if (!this.roomUrl) return false;

    try {
      const resp = await fetch(`${this.roomUrl}/api/orders/webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: order.customerName,
          customer_phone: order.customerPhone,
          items: order.items,
          total_amount: order.totalAmount,
          currency: order.currency ?? 'KES',
          notes: order.notes ?? 'Mtihani Platform automated order',
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      return resp.ok;
    } catch {
      return false;
    }
  }

  public async checkHealth(): Promise<{
    configured: { room: boolean; whatsapp: boolean };
    roomHealthy: boolean | null;
    whatsappHealthy: boolean | null;
  }> {
    const configured = this.isConfigured();
    let roomHealthy: boolean | null = null;
    let whatsappHealthy: boolean | null = null;

    if (configured.room) {
      try {
        const res = await fetch(`${this.roomUrl}/health`, {
          signal: AbortSignal.timeout(this.timeoutMs),
        });
        roomHealthy = res.ok;
      } catch {
        roomHealthy = false;
      }
    }

    if (configured.whatsapp) {
      try {
        const res = await fetch(`${this.whatsappUrl}/health`, {
          signal: AbortSignal.timeout(this.timeoutMs),
        });
        whatsappHealthy = res.ok;
      } catch {
        whatsappHealthy = false;
      }
    }

    return { configured, roomHealthy, whatsappHealthy };
  }
}
