import React, {useState} from 'react';


export default function AmountInput({value, onChange, ...props}) {
  const [draft, setDraft] = useState(null);
  return <input {...props} type="text" inputMode="decimal" placeholder="0"
    value={draft ?? String(value)}
    onFocus={() => setDraft(value === 0 ? '' : String(value))}
    onChange={event => {
      const text = event.target.value;
      if (!/^\d*(?:\.\d{0,2})?$/.test(text)) return;
      const normalized = text.replace(/^0+(?=\d)/, '');
      setDraft(normalized);
      onChange(Number(normalized) || 0);
    }}
    onBlur={() => setDraft(null)} />;
}
