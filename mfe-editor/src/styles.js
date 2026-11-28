export const EDITOR_SHADOW_STYLES = `
  :host {
    display: block;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    color: #fdf4ff;
  }

  * {
    box-sizing: border-box;
  }

  .editor-stack {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .card {
    background: linear-gradient(180deg, rgba(35, 17, 64, 0.94) 0%, rgba(24, 11, 46, 0.96) 100%);
    border: 1px solid rgba(255, 62, 157, 0.34);
    border-radius: 14px;
    padding: 1.35rem;
    box-shadow: 0 10px 28px rgba(10, 4, 22, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06);
  }

  .card-edit {
    border-color: rgba(0, 229, 255, 0.5);
    background: linear-gradient(180deg, rgba(32, 20, 68, 0.96) 0%, rgba(20, 12, 46, 0.98) 100%);
    box-shadow: 0 10px 28px rgba(0, 229, 255, 0.12);
  }

  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }

  .card-title {
    margin: 0;
    font-size: 1.02rem;
    font-weight: 700;
    color: #ffffff;
  }

  .tech-badge {
    font-size: 0.72rem;
    font-weight: 700;
    padding: 0.22rem 0.6rem;
    border-radius: 999px;
    background: rgba(255, 62, 157, 0.18);
    border: 1px solid rgba(255, 62, 157, 0.48);
    color: #ff85c0;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    margin-bottom: 0.95rem;
  }

  label {
    font-size: 0.82rem;
    font-weight: 600;
    color: #e9d5ff;
  }

  input[type="text"] {
    width: 100%;
    padding: 0.68rem 0.85rem;
    border: 1px solid rgba(192, 132, 252, 0.38);
    border-radius: 9px;
    font-size: 0.92rem;
    color: #ffffff;
    background: rgba(15, 7, 30, 0.85);
    transition: border-color 0.15s, box-shadow 0.15s;
  }

  input[type="text"]::placeholder {
    color: #9d84bd;
  }

  input[type="text"]:focus {
    outline: none;
    border-color: #ff3e9d;
    box-shadow: 0 0 0 3px rgba(255, 62, 157, 0.25);
  }

  .checkbox-row {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.65rem 0.8rem;
    border-radius: 9px;
    background: rgba(15, 7, 30, 0.7);
    border: 1px solid rgba(0, 229, 255, 0.25);
    margin-bottom: 1rem;
    cursor: pointer;
    user-select: none;
  }

  .checkbox-row input[type="checkbox"] {
    width: 17px;
    height: 17px;
    accent-color: #00e5ff;
    cursor: pointer;
  }

  .checkbox-row span {
    font-size: 0.88rem;
    font-weight: 500;
    color: #f3e8ff;
  }

  .btn-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }

  button {
    padding: 0.65rem 1rem;
    border-radius: 9px;
    font-size: 0.88rem;
    font-weight: 700;
    cursor: pointer;
    border: 1px solid transparent;
    transition: filter 0.15s, transform 0.1s, opacity 0.15s;
  }

  button:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .btn-primary {
    background: linear-gradient(135deg, #ff2e93 0%, #ff7b3b 68%, #ffb347 100%);
    color: #160729;
    width: 100%;
    box-shadow: 0 4px 16px rgba(255, 46, 147, 0.35);
  }

  .btn-primary:hover:not(:disabled) {
    filter: brightness(1.08);
  }

  .btn-save {
    background: linear-gradient(135deg, #00e5ff 0%, #00b4d8 100%);
    color: #0b132b;
    flex: 1;
    box-shadow: 0 4px 14px rgba(0, 229, 255, 0.28);
  }

  .btn-save:hover:not(:disabled) {
    filter: brightness(1.08);
  }

  .btn-danger-outline {
    background: rgba(255, 59, 107, 0.12);
    border-color: rgba(255, 92, 138, 0.55);
    color: #ff85a1;
  }

  .btn-danger-outline:hover:not(:disabled) {
    background: rgba(255, 59, 107, 0.24);
  }

  .btn-danger-solid {
    background: linear-gradient(135deg, #ff2a6d 0%, #d90429 100%);
    color: #ffffff;
  }

  .btn-danger-solid:hover:not(:disabled) {
    filter: brightness(1.1);
  }

  .btn-ghost {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(255, 255, 255, 0.16);
    color: #e9d5ff;
  }

  .btn-ghost:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.14);
  }

  .close-link {
    background: transparent;
    color: #c4b5fd;
    padding: 0.25rem 0.5rem;
    font-size: 0.8rem;
  }

  .close-link:hover {
    color: #ff85c0;
  }

  .alert {
    padding: 0.7rem 0.85rem;
    border-radius: 9px;
    font-size: 0.83rem;
    margin-bottom: 0.9rem;
    line-height: 1.4;
  }

  .alert-error {
    background: rgba(255, 59, 107, 0.16);
    border: 1px solid rgba(255, 92, 138, 0.5);
    color: #ffb3c6;
  }

  .alert-success {
    background: rgba(0, 245, 212, 0.14);
    border: 1px solid rgba(0, 245, 212, 0.45);
    color: #72efdd;
  }

  .confirm-box {
    margin-top: 0.9rem;
    padding: 0.85rem;
    border-radius: 10px;
    background: rgba(59, 12, 36, 0.85);
    border: 1px solid rgba(255, 92, 138, 0.55);
    color: #ffd6e0;
    font-size: 0.84rem;
  }

  .confirm-box p {
    margin: 0 0 0.65rem;
    font-weight: 600;
  }

  .hint-card {
    background: rgba(28, 13, 52, 0.72);
    border: 1px dashed rgba(255, 142, 60, 0.45);
    border-radius: 12px;
    padding: 1rem 1.15rem;
    font-size: 0.83rem;
    color: #e9d5ff;
    line-height: 1.45;
  }

  .hint-card code {
    color: #ffb347;
    background: rgba(15, 7, 30, 0.65);
    padding: 0.1rem 0.35rem;
    border-radius: 4px;
  }

  .id-pill {
    display: inline-block;
    margin-top: 0.2rem;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.75rem;
    background: rgba(0, 229, 255, 0.14);
    border: 1px solid rgba(0, 229, 255, 0.35);
    color: #80f3ff;
    padding: 0.16rem 0.5rem;
    border-radius: 6px;
  }
`;
