import React from 'react';
import { createRoot } from 'react-dom/client';
import { TodoEditorApp } from './TodoEditorApp.jsx';
import { EDITOR_SHADOW_STYLES } from './styles.js';

export const version = typeof __MFE_VERSION__ !== 'undefined' ? __MFE_VERSION__ : '1.0.0';
export const framework = 'React 18';

/**
 * Custom Element <todo-editor> que encapsula la aplicación React 18
 * dentro de un Shadow DOM abierto y expone el atributo `api-url`.
 */
export class TodoEditorElement extends HTMLElement {
  static version = version;
  static framework = framework;

  static get observedAttributes() {
    return ['api-url'];
  }

  constructor() {
    super();
    this._root = null;
    this._mountPoint = null;
  }

  connectedCallback() {
    if (!this.shadowRoot) {
      const shadow = this.attachShadow({ mode: 'open' });
      const styleTag = document.createElement('style');
      styleTag.textContent = EDITOR_SHADOW_STYLES;

      this._mountPoint = document.createElement('div');
      shadow.appendChild(styleTag);
      shadow.appendChild(this._mountPoint);
    } else if (!this._mountPoint) {
      this._mountPoint = this.shadowRoot.querySelector('div');
    }

    this.setAttribute('data-version', version);

    if (!this._root && this._mountPoint) {
      this._root = createRoot(this._mountPoint);
    }
    this._renderReactTree();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (name === 'api-url' && oldValue !== newValue && this._root) {
      this._renderReactTree();
    }
  }

  disconnectedCallback() {
    if (this._root) {
      // Desmontar el árbol React dispara el cleanup de useEffect,
      // removiendo los addEventListener en window.
      this._root.unmount();
      this._root = null;
    }
  }

  _renderReactTree() {
    if (!this._root) return;
    const apiUrl = this.getAttribute('api-url') || '';
    this._root.render(React.createElement(TodoEditorApp, { apiUrl }));
  }
}

if (!customElements.get('todo-editor')) {
  customElements.define('todo-editor', TodoEditorElement);
}
