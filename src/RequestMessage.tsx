import { useRef, useState } from 'react';

/** Give this a key made from the text, so a new message replaces the old one. */
export function RequestMessage({ text }: { text: string }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState('');

  async function copy() {
    const field = box.current!;
    try {
      await navigator.clipboard.writeText(field.value);
      setStatus('Message copied.');
    } catch {
      // Some browsers block the clipboard, so leave the text selected instead.
      field.select();
      setStatus('Press Ctrl+C to copy the selected message.');
    }
  }

  return (
    <div className="message">
      <label>
        Message to the schedule office
        <textarea ref={box} defaultValue={text} rows={12} />
      </label>
      <button onClick={copy}>Copy message</button>
      <span role="status">{status}</span>
    </div>
  );
}
