import { LitElement, html, css } from 'lit';

const SHELL_VERSION = typeof __SHELL_VERSION__ !== 'undefined' ? __SHELL_VERSION__ : '1.0.0';

/**
 * Shell Anfitrión (<todo-shell>) implementado con Lit 3.
 *
 * Responsabilidades exclusivas:
 * 1. Renderizar el layout general (cabecera, dos zonas/slots y pie con versiones).
 * 2. Leer ./config.json y ./registry.json en tiempo de ejecución (cero URLs en código).
 * 3. Importar dinámicamente cada MFE con import(), instanciar su Custom Element
 *    y pasarle únicamente el atributo `api-url`.
 * 4. Aislar fallos: si un MFE no carga, mostrar aviso en su zona sin afectar al resto.
 * 5. Cero lógica de negocio y cero llamadas a la API de tareas.
 */
export class TodoShell extends LitElement {
  static properties = {
    bootError: { type: String },
    loadingConfig: { type: Boolean },
    apiUrl: { type: String },
    mfeStates: { type: Object }
  };

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      color: #fdf4ff;
    }

    header {
      background: linear-gradient(120deg, #1b0a33 0%, #3d1259 42%, #8c1d6b 76%, #ff6b4a 100%);
      color: #ffffff;
      padding: 1.3rem 1.75rem;
      border-bottom: 2px solid rgba(255, 107, 157, 0.55);
      box-shadow: 0 6px 28px rgba(255, 62, 157, 0.22);
    }

    .header-inner {
      max-width: 1280px;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.85rem;
    }

    .brand-badge {
      width: 42px;
      height: 42px;
      border-radius: 11px;
      background: linear-gradient(135deg, #ff2e93 0%, #ff8a3d 60%, #ffd166 100%);
      display: grid;
      place-items: center;
      font-weight: 800;
      font-size: 1.05rem;
      color: #1a082e;
      box-shadow: 0 4px 16px rgba(255, 46, 147, 0.5);
    }

    h1 {
      margin: 0;
      font-size: 1.25rem;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: #ffffff;
      text-shadow: 0 2px 10px rgba(18, 8, 34, 0.45);
    }

    .subtitle {
      margin: 0.2rem 0 0;
      font-size: 0.82rem;
      color: #ffe3f1;
    }

    .arch-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    .pill {
      font-size: 0.75rem;
      padding: 0.32rem 0.7rem;
      border-radius: 999px;
      background: rgba(18, 8, 34, 0.48);
      border: 1px solid rgba(0, 229, 255, 0.45);
      color: #ccfaff;
      backdrop-filter: blur(6px);
    }

    main {
      flex: 1;
      width: 100%;
      max-width: 1280px;
      margin: 0 auto;
      padding: 1.5rem 1.5rem 2rem;
    }

    .boot-error {
      background: rgba(255, 59, 107, 0.16);
      border: 1px solid rgba(255, 92, 138, 0.5);
      color: #ffb3c6;
      padding: 1.25rem;
      border-radius: 12px;
      margin-bottom: 1.5rem;
    }

    .workspace-grid {
      display: grid;
      grid-template-columns: minmax(320px, 410px) minmax(0, 1fr);
      gap: 1.5rem;
      align-items: start;
    }

    @media (max-width: 920px) {
      .workspace-grid {
        grid-template-columns: 1fr;
      }
    }

    .zone-wrapper {
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
      min-width: 0;
    }

    .zone-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 0.25rem;
      font-size: 0.76rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #d8b4fe;
    }

    .status-dot {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      font-weight: 600;
      color: #f5d0fe;
    }

    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #94a3b8;
    }
    .dot.ready {
      background: #00f5d4;
      box-shadow: 0 0 8px rgba(0, 245, 212, 0.8);
    }
    .dot.loading {
      background: #ffb347;
      box-shadow: 0 0 8px rgba(255, 179, 71, 0.8);
    }
    .dot.error {
      background: #ff3b6b;
      box-shadow: 0 0 8px rgba(255, 59, 107, 0.8);
    }

    .mfe-fallback {
      background: rgba(31, 16, 56, 0.85);
      border: 1px dashed rgba(255, 107, 157, 0.4);
      border-radius: 14px;
      padding: 1.5rem;
      color: #e9d5ff;
      font-size: 0.9rem;
    }

    .mfe-error-card {
      background: rgba(48, 16, 58, 0.92);
      border: 1px solid rgba(255, 142, 60, 0.5);
      border-left: 4px solid #ff8e3c;
      border-radius: 12px;
      padding: 1.25rem;
      color: #ffe8d6;
    }

    .mfe-error-card h3 {
      margin: 0 0 0.4rem;
      font-size: 0.98rem;
      color: #ffb347;
    }

    .mfe-error-card p {
      margin: 0.35rem 0;
      font-size: 0.85rem;
      line-height: 1.45;
      word-break: break-word;
    }

    .mfe-error-card code {
      background: rgba(18, 8, 34, 0.65);
      color: #00e5ff;
      padding: 0.12rem 0.35rem;
      border-radius: 4px;
      font-size: 0.8rem;
    }

    .retry-btn {
      margin-top: 0.75rem;
      padding: 0.45rem 0.9rem;
      border-radius: 8px;
      border: 1px solid #ff8e3c;
      background: linear-gradient(135deg, #ff2e93, #ff8a3d);
      color: #ffffff;
      font-weight: 600;
      font-size: 0.82rem;
      cursor: pointer;
    }

    .retry-btn:hover {
      filter: brightness(1.1);
    }

    footer {
      background: rgba(18, 8, 34, 0.92);
      border-top: 1px solid rgba(255, 62, 157, 0.3);
      padding: 0.95rem 1.5rem;
      font-size: 0.8rem;
      color: #d8b4fe;
      backdrop-filter: blur(8px);
    }

    .footer-inner {
      max-width: 1280px;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }

    .version-list {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.6rem;
    }

    .version-chip {
      background: rgba(43, 21, 77, 0.9);
      border: 1px solid rgba(0, 229, 255, 0.35);
      border-radius: 6px;
      padding: 0.22rem 0.55rem;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.76rem;
      color: #ccfaff;
    }

    .version-chip.offline {
      background: rgba(255, 59, 107, 0.16);
      border-color: rgba(255, 92, 138, 0.5);
      color: #ff9ebb;
    }
  `;

  constructor() {
    super();
    this.bootError = '';
    this.loadingConfig = true;
    this.apiUrl = '';
    this.mfeStates = {};
    this._registryMfes = [];
  }

  connectedCallback() {
    super.connectedCallback();
    this._bootstrapShell();
  }

  async _bootstrapShell() {
    this.loadingConfig = true;
    this.bootError = '';

    try {
      const [configRes, registryRes] = await Promise.all([
        fetch('./config.json', { cache: 'no-store' }),
        fetch('./registry.json', { cache: 'no-store' })
      ]);

      if (!configRes.ok) {
        throw new Error(`No se pudo cargar config.json (HTTP ${configRes.status})`);
      }
      if (!registryRes.ok) {
        throw new Error(`No se pudo cargar registry.json (HTTP ${registryRes.status})`);
      }

      const config = await configRes.json();
      const registry = await registryRes.json();

      if (!config.apiUrl || typeof config.apiUrl !== 'string') {
        throw new Error('config.json debe definir la propiedad "apiUrl".');
      }

      // Normaliza apiUrl sin barra final (según el contrato de la sección 3.4)
      this.apiUrl = config.apiUrl.replace(/\/+$/, '');
      this._registryMfes = Array.isArray(registry.mfes) ? registry.mfes : [];

      const initialStates = {};
      for (const mfe of this._registryMfes) {
        initialStates[mfe.slot] = {
          ...mfe,
          status: 'loading',
          version: mfe.version || null,
          framework: null,
          error: null
        };
      }
      this.mfeStates = initialStates;
      this.loadingConfig = false;

      await this.updateComplete;

      // Carga todos los MFE en paralelo de forma resiliente (un fallo no detiene al resto)
      await Promise.allSettled(this._registryMfes.map((mfe) => this._loadSingleMfe(mfe)));
    } catch (err) {
      this.loadingConfig = false;
      this.bootError = err instanceof Error ? err.message : String(err);
    }
  }

  async _loadSingleMfe(mfe) {
    this._updateMfeState(mfe.slot, { status: 'loading', error: null });

    try {
      const mod = await import(/* @vite-ignore */ mfe.url);
      const ElementCtor = customElements.get(mfe.tag);

      if (!ElementCtor) {
        throw new Error(
          `El módulo se descargó pero no registró el Custom Element <${mfe.tag}>.`
        );
      }

      let slotHost = this.querySelector(`[slot="${mfe.slot}"]`);
      if (!slotHost) {
        slotHost = document.createElement('div');
        slotHost.id = mfe.slot;
        slotHost.setAttribute('slot', mfe.slot);
        this.appendChild(slotHost);
      }

      slotHost.replaceChildren();
      const mfeElement = document.createElement(mfe.tag);
      mfeElement.setAttribute('api-url', this.apiUrl);
      slotHost.appendChild(mfeElement);

      // Detecta dinámicamente la versión y tecnología expuesta por el propio MFE
      const detectedVersion =
        ElementCtor.version ||
        mod.version ||
        mfeElement.getAttribute('data-version') ||
        mfe.version ||
        '1.0.0';
      const detectedFramework = ElementCtor.framework || mod.framework || '';

      this._updateMfeState(mfe.slot, {
        status: 'ready',
        version: detectedVersion,
        framework: detectedFramework,
        error: null
      });
    } catch (err) {
      // Limpia el slot si había algo previo
      const slotHost = this.querySelector(`[slot="${mfe.slot}"]`);
      if (slotHost) {
        slotHost.replaceChildren();
      }
      this._updateMfeState(mfe.slot, {
        status: 'error',
        error: err instanceof Error ? err.message : String(err)
      });
    }
  }

  _updateMfeState(slotName, patch) {
    this.mfeStates = {
      ...this.mfeStates,
      [slotName]: {
        ...(this.mfeStates[slotName] || {}),
        ...patch
      }
    };
  }

  _renderZone(slotName, defaultLabel) {
    const info = this.mfeStates[slotName];
    const status = info?.status || (this.loadingConfig ? 'loading' : 'idle');

    return html`
      <section class="zone-wrapper" aria-label=${defaultLabel}>
        <div class="zone-header">
          <span>${defaultLabel} · ${info?.name || slotName}</span>
          <span class="status-dot">
            <span class="dot ${status}"></span>
            ${status === 'ready'
              ? 'Operativo'
              : status === 'loading'
                ? 'Cargando módulo...'
                : status === 'error'
                  ? 'No disponible'
                  : 'Pendiente'}
          </span>
        </div>

        ${status === 'loading'
          ? html`<div class="mfe-fallback">Importando microfrontend remoto...</div>`
          : ''}

        ${status === 'error'
          ? html`
              <div class="mfe-error-card" role="alert">
                <h3>Microfrontend "${info.name}" no pudo cargarse</h3>
                <p>
                  El Shell aisló este fallo: el resto de la aplicación continúa funcionando con
                  normalidad.
                </p>
                <p>Origen: <code>${info.url}</code></p>
                <p>Detalle: <code>${info.error}</code></p>
                <button class="retry-btn" @click=${() => this._loadSingleMfe(info)}>
                  Reintentar carga
                </button>
              </div>
            `
          : ''}

        <slot name=${slotName}></slot>
      </section>
    `;
  }

  render() {
    const mfeEntries = Object.values(this.mfeStates);

    return html`
      <header>
        <div class="header-inner">
          <div class="brand">
            <div class="brand-badge">MFE</div>
            <div>
              <h1>Gestor de Tareas · Arquitectura Microfrontends</h1>
              <p class="subtitle">
                Shell desacoplado (Cuenta AWS A) · Editor y Viewer independientes (Cuentas B y C)
              </p>
            </div>
          </div>
          <div class="arch-pills">
            <span class="pill">Shell: Lit 3</span>
            <span class="pill">Custom Elements + Shadow DOM</span>
            <span class="pill">Contrato por CustomEvents</span>
          </div>
        </div>
      </header>

      <main>
        ${this.bootError
          ? html`
              <div class="boot-error" role="alert">
                <strong>Error de configuración en el Shell:</strong> ${this.bootError}
              </div>
            `
          : ''}

        <div class="workspace-grid">
          ${this._renderZone('slot-editor', 'Zona de Comandos (Escritura)')}
          ${this._renderZone('slot-viewer', 'Zona de Consultas (Lectura)')}
        </div>
      </main>

      <footer>
        <div class="footer-inner">
          <div class="version-list">
            <span class="version-chip">shell v${SHELL_VERSION} (Lit 3)</span>
            ${mfeEntries.map((mfe) =>
              mfe.status === 'ready'
                ? html`
                    <span class="version-chip">
                      ${mfe.name} v${mfe.version}${mfe.framework ? ` (${mfe.framework})` : ''}
                    </span>
                  `
                : html`
                    <span class="version-chip offline">
                      ${mfe.name}: ${mfe.status === 'loading' ? 'cargando...' : 'sin conexión'}
                    </span>
                  `
            )}
          </div>
          <span>Despliegue independiente en Amazon S3 + CloudFront (OAC)</span>
        </div>
      </footer>
    `;
  }
}

if (!customElements.get('todo-shell')) {
  customElements.define('todo-shell', TodoShell);
}
