import { describe, it, expect, beforeEach } from 'vitest';
import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { NativeSetterStrategy } from '../src/content/fill';

describe('React Controlled Input Integration Test', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  it('native-setter updates React-controlled input state correctly', async () => {
    function ControlledForm() {
      const [name, setName] = useState('');
      return (
        <div>
          <label htmlFor="react-name">Candidate Name</label>
          <input
            id="react-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <span data-testid="display-name">{name}</span>
        </div>
      );
    }

    const root = ReactDOM.createRoot(container);
    await new Promise<void>((resolve) => {
      root.render(<ControlledForm />);
      setTimeout(resolve, 50);
    });

    const input = container.querySelector<HTMLInputElement>('#react-name')!;
    expect(input.value).toBe('');

    // Apply native setter strategy
    NativeSetterStrategy.fill(input, 'Ada Lovelace');

    // Allow React state flush
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(input.value).toBe('Ada Lovelace');
    const display = container.querySelector('[data-testid="display-name"]');
    expect(display?.textContent).toBe('Ada Lovelace');

    root.unmount();
    container.remove();
  });
});
