export default function ExplorationMap() {
  return (
    <figure className="op-map" aria-label="A student at a starting point with branching paths toward creating, understanding and contributing">
      <div className="op-map-caption"><span>FIELD NOTES / YOUR FUTURE</span><span>No fixed destination</span></div>
      <svg viewBox="0 0 520 490" role="img" aria-labelledby="exploration-map-title">
        <title id="exploration-map-title">Start with you. There is more than one way forward.</title>
        <defs><pattern id="op-map-dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#c9cfbc" /></pattern></defs>
        <rect x="8" y="8" width="504" height="474" rx="120" fill="url(#op-map-dots)" />
        <path d="M258 412C179 367 272 310 202 267S87 225 108 111" stroke="#d6dfc7" strokeWidth="28" strokeLinecap="round" fill="none" />
        <path d="M258 412C179 367 272 310 202 267S87 225 108 111" className="op-map-route" stroke="#527359" />
        <path d="M231 328C354 329 401 270 396 165" className="op-map-route" stroke="#ae744f" />
        <path d="M202 267C239 232 280 208 265 70" className="op-map-route" stroke="#839664" />
        <path d="M306 304c-4-39 27-64 57-45" fill="none" stroke="#ae744f" strokeWidth="2" strokeDasharray="4 7" />
        <g fill="#fbfaf6" stroke="#527359" strokeWidth="2"><circle cx="108" cy="111" r="10" /><circle cx="202" cy="267" r="7" /><circle cx="265" cy="70" r="10" /><circle cx="396" cy="165" r="10" /></g>
        <g transform="translate(38 137) rotate(-7)"><rect width="155" height="58" rx="3" fill="#f1dfb4" /><text x="16" y="24" fill="#715438" fontSize="11" letterSpacing="1">FOLLOW A SPARK</text><text x="16" y="43" fill="#374d3e" fontSize="17" fontFamily="Georgia, serif">Make something.</text></g>
        <g transform="translate(195 91) rotate(4)"><rect width="174" height="58" rx="3" fill="#e1e8d5" /><text x="15" y="24" fill="#4d6446" fontSize="11" letterSpacing="1">ASK A QUESTION</text><text x="15" y="43" fill="#374d3e" fontSize="17" fontFamily="Georgia, serif">Understand more.</text></g>
        <g transform="translate(318 193) rotate(5)"><rect width="174" height="58" rx="3" fill="#eeded3" /><text x="15" y="24" fill="#79553f" fontSize="11" letterSpacing="1">FIND YOUR PEOPLE</text><text x="15" y="43" fill="#374d3e" fontSize="17" fontFamily="Georgia, serif">Make a difference.</text></g>
        <g transform="translate(225 320)"><ellipse cx="27" cy="96" rx="28" ry="7" fill="#d5dbc9" /><path d="m15 62-5 31m29-31 6 31" stroke="#304f40" strokeWidth="11" strokeLinecap="round" /><path d="M5 61V37c0-24 44-24 44 0v24" fill="#b78054" /><circle cx="27" cy="12" r="17" fill="#dfb896" /><path d="M10 13C4-15 49-16 44 14L34 3 10 13Z" fill="#304f40" /><path d="m7 36-15 14m52-14 12-13" stroke="#b78054" strokeWidth="10" strokeLinecap="round" /><path d="m56 23 5-8" stroke="#dfb896" strokeWidth="8" strokeLinecap="round" /><rect x="14" y="28" width="26" height="30" rx="8" fill="#e2d4a9" /></g>
        <text x="285" y="427" fill="#4b634e" fontSize="16" fontFamily="Georgia, serif" fontStyle="italic">you are here</text><path d="m287 434-25 6 8-9" stroke="#4b634e" fill="none" />
        <path d="m443 58 4 11 11 4-11 4-4 11-4-11-11-4 11-4Z" fill="#bc8956" />
        <path d="M60 315q-17-26 8-35 6 22-8 35Zm0 0q24-18 32 3-18 13-32-3Z" fill="#a6b68a" /><path d="M60 311v34" stroke="#758c62" strokeWidth="2" />
      </svg>
      <figcaption><span className="op-map-dot" /> A starting point. Not a final answer.</figcaption>
    </figure>
  );
}