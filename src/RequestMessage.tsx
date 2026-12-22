import { useRef, useState } from 'react';

interface Props {
  text: string;
  subject: string;
}

/** Give this a key made from the text, so a new message replaces the old one. */
export function RequestMessage({ text, subject }: Props) {
  const [message, setMessage] = useState(text);
  const [status, setStatus] = useState('');
  const details = useRef<HTMLDetailsElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setStatus('Copied. Paste it in an email or chat.');
    } catch {
      // Some browsers block the clipboard, so show the text selected instead.
      details.current!.open = true;
      box.current!.select();
      setStatus('Press Ctrl+C to copy the selected message.');
    }
  }

  const body = encodeURIComponent(message.replace(/\r?\n/g, '\r\n'));

  return (
    <div className="message">
      <div className="actions">
        <button onClick={copy}>Copy the request</button>
        <a className="button secondary" href={`mailto:?subject=${encodeURIComponent(subject)}&body=${body}`}>
          Open in email
        </a>
      </div>
      <span role="status">{status}</span>
      <details ref={details}>
        <summary>Read or edit the request</summary>
        <textarea
          ref={box}
          aria-label="Request to the schedule office"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={12}
        />
      </details>
    </div>
  );
}
