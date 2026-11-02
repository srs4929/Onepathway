export default function PossibilityUniverse() {
  return (
    <svg className="identity-universe" viewBox="0 0 600 620" fill="none" role="img" aria-labelledby="identity-universe-title" aria-describedby="identity-universe-description">
      <title id="identity-universe-title">A universe of possibilities</title>
      <desc id="identity-universe-description">A university student with a backpack explores a constellation of a paint palette, laptop, open book, idea, growing plant, globe and a handmade prototype.</desc>
      <defs>
        <pattern id="universe-paper" width="13" height="17" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r=".65" fill="#657252" opacity=".12" /><circle cx="10" cy="12" r=".5" fill="#657252" opacity=".08" /></pattern>
      </defs>
      {/* An open, layered world rather than a frame around a diagram. */}
      <path d="M88 172C126 68 257 26 374 65c80 27 166 97 144 202-17 78 50 141-10 219-68 90-171 62-273 52C102 524 26 432 60 332c19-56 4-95 28-160Z" fill="#e9eddf" />
      <path d="M132 181C185 93 326 74 403 151c67 66 10 124 56 188 33 46 11 119-61 139-94 27-199-21-229-85-29-64-85-133-37-212Z" fill="#f1eedf" />
      <circle cx="339" cy="218" r="106" fill="#f7f4e9" />
      <path d="M88 172C126 68 257 26 374 65c80 27 166 97 144 202-17 78 50 141-10 219-68 90-171 62-273 52C102 524 26 432 60 332c19-56 4-95 28-160Z" fill="url(#universe-paper)" />
      <g stroke="#a7b294" strokeWidth="1.3" strokeLinecap="round">
        <path d="M143 196C123 101 332 77 423 173S515 384 432 422" strokeDasharray="2 8" />
        <path d="M112 317c39 80 114-66 188-57 67 8 80 87 179 66" strokeDasharray="2 8" />
        <path d="M197 451C83 430 66 297 138 231M316 115c-19 44-11 55 4 77" />
        <path d="M345 457c40-53 111-38 136-83" strokeDasharray="2 8" />
      </g>
      <g fill="#9aa77f"><circle cx="163" cy="117" r="3" /><circle cx="361" cy="119" r="3" /><circle cx="499" cy="267" r="3" /><circle cx="101" cy="388" r="3" /><circle cx="415" cy="386" r="3" /><circle cx="202" cy="281" r="3" /><circle cx="221" cy="196" r="2" /></g>
      <g fill="#b68b58"><path d="m211 74 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" /><path d="m467 250 3 8 8 3-8 3-3 8-3-8-8-3 8-3Z" /><path d="m83 267 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" /><path d="m378 343 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" /></g>
      {/* Creative palette and a brush, suspended at the edge of the world. */}
      <g className="universe-palette" transform="translate(91 156) rotate(-16 43 36)">
        <ellipse cx="47" cy="76" rx="46" ry="6" fill="#d6d8c5" opacity=".5" />
        <path d="M9 47C-3 24 21 0 52 5c24 4 43 21 35 38-5 11-20 3-26 8-8 7 1 21-16 21-15 0-30-11-36-25Z" fill="#dfc596" stroke="#b99f77" strokeWidth="1.3" />
        <ellipse cx="49" cy="48" rx="9" ry="6" fill="#f6f3e8" transform="rotate(25 49 48)" />
        <circle cx="24" cy="28" r="7" fill="#b9775b" /><circle cx="43" cy="19" r="7" fill="#748a65" /><circle cx="64" cy="25" r="6" fill="#c5a151" /><circle cx="23" cy="48" r="6" fill="#597879" />
        <path d="m70 61 21-43" stroke="#3d5b4c" strokeWidth="5" strokeLinecap="round" /><path d="m91 18 4-15c-11 2-14 8-9 13Z" fill="#a57352" />
      </g>
      {/* Book: a different kind of discovery. */}
      <g transform="translate(244 79) rotate(9 42 30)">
        <path d="M0 5c19-7 30-5 43 3 15-10 30-11 47-7v60c-20-3-31 0-47 8-14-8-26-9-43-5Z" fill="#d8c6a5" />
        <path d="M4 0c15-4 27-2 39 7v56C30 54 20 54 4 58Zm39 7C57-3 68-4 86-2v56c-17-1-30 2-43 9Z" fill="#fffaf0" stroke="#bdb698" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="m13 16 22 3m-22 7 22 3m-22 7 22 3M53 17l23-4m-23 14 23-4m-23 14 23-4" stroke="#b2b99c" strokeWidth="2" strokeLinecap="round" />
        <path d="m65 1 7-2v22l-4-3-3 4Z" fill="#b77c5e" />
      </g>
      {/* A laptop with code, one possibility among many. */}
      <g transform="translate(392 165) rotate(12 55 35)">
        <path d="M9 4a5 5 0 0 1 5-5h79a5 5 0 0 1 5 5v55H9Z" fill="#456457" />
        <path d="M16 6h75v45H16Z" fill="#dae4d0" />
        <path d="M19 9h69v8H19Z" fill="#c4d1b9" /><g fill="#79916b"><circle cx="23" cy="13" r="1.5" /><circle cx="29" cy="13" r="1.5" /><circle cx="35" cy="13" r="1.5" /></g>
        <path d="m34 26-7 6 7 6m36-12 7 6-7 6m-13-15-6 19" stroke="#4d7057" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M9 57 0 69c28 6 72 6 107 0l-9-12Z" fill="#8a9f8c" /><path d="M43 59h22l3 6H40Z" fill="#c2cdb8" />
      </g>
      {/* A small, tactile prototype. */}
      <g transform="translate(74 316) rotate(-8 42 40)">
        <path d="M8 62 48 42l39 21-39 23Z" fill="#d7ddc8" />
        <path d="m19 22 26-15 27 15-27 17Z" fill="#d3b17b" /><path d="M19 22v32l26 15V39Z" fill="#b78c58" /><path d="m45 39 27-17v32L45 69Z" fill="#e7cb9a" />
        <path d="M45 7V-7m0 0 12-7M45-7 33-14" stroke="#4f735c" strokeWidth="2" strokeLinecap="round" />
        <circle cx="31" cy="-16" r="5" fill="#8da17a" /><circle cx="59" cy="-16" r="5" fill="#b67c5c" />
      </g>
      {/* Community and a world to understand. */}
      <g transform="translate(444 331) rotate(11 30 30)">
        <circle cx="30" cy="28" r="30" fill="#d5dfcb" stroke="#78916f" strokeWidth="1.5" />
        <ellipse cx="30" cy="28" rx="14" ry="30" stroke="#78916f" strokeWidth="1.2" /><path d="M1 28h58M6 12c15 8 32 8 48 0M6 44c15-8 32-8 48 0" stroke="#78916f" strokeWidth="1.2" />
        <path d="M4 53c17 15 41 12 54-4M30 62v14M16 78h29" stroke="#456457" strokeWidth="3" strokeLinecap="round" />
      </g>
      {/* An idea, lightly held. */}
      <g transform="translate(350 232) rotate(15)">
        <path d="M0 4c0-24 35-25 35 0 0 10-9 12-9 24H10C10 16 0 14 0 4Z" fill="#ead6a2" stroke="#bd9b5b" strokeWidth="1.5" />
        <path d="m12 6 6 7 6-7m-6 7v14m-7 5h15m-13 5h11" stroke="#9d8153" strokeWidth="2" strokeLinecap="round" />
        <path d="M17-24v-6m-26 12-5-4m55 4 5-4M-13 4h-6m66 0h6" stroke="#baa067" strokeWidth="1.8" strokeLinecap="round" />
      </g>
      {/* Foreground land and a student seen from behind. */}
      <path d="M143 542c44-38 102-39 153-32 61 8 129-10 165 23-51 40-240 51-318 9Z" fill="#dbe2ce" />
      <path d="M169 548c87-19 156-8 236-18" stroke="#b5c3a1" strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx="294" cy="537" rx="48" ry="9" fill="#b8c6a5" opacity=".7" />
      <g className="universe-student">
        <path d="m273 439-7 85 20 1 12-80m4-7 8 85 19-3-5-87" fill="#3c594d" />
        <path d="m265 521-8 14c-1 5 25 5 29 1v-13m24-1 3 13c4 4 29 3 28-2l-14-14" fill="#273f36" />
        <path d="M268 354c-17 9-20 38-24 65l17 4 7-43m51-27c19 11 24 43 29 62l-15 8-16-43" fill="#b7825c" />
        <path d="m245 416-1 14c1 8 11 10 15 0l3-10m70-1 4 13c4 7 15 2 13-5l-3-14" fill="#dbb08c" />
        <path d="M264 356c12-15 46-17 61 0l5 87c-20 10-49 8-69 0Z" fill="#c8956c" />
        <path d="m282 336-1 17c5 8 23 8 28-1l-2-18" fill="#c89b78" />
        <path d="M271 310c-2-39 48-43 51-7l-3 28c-5 19-33 22-43 4Z" fill="#dbb08c" />
        <path d="M270 317c-12-16-7-45 15-49 20-5 40 7 40 30l-4 24-9-12-6-23c-10 11-26 10-33 8Z" fill="#344e41" />
        <path d="M278 356c-11 15-10 39-11 55m45-55c8 13 11 31 13 53" stroke="#7d6347" strokeWidth="6" />
        <path d="M274 378c0-18 40-19 42 0l5 49c-12 9-39 10-51 0Z" fill="#e0d0a6" stroke="#b4a17a" strokeWidth="1.5" />
        <path d="M282 369v-6c0-9 22-9 23 0v6" stroke="#ad9871" strokeWidth="3" /><path d="M277 404h37v18c-12 5-24 5-37 0Z" fill="#cfbc91" /><path d="M290 404v8h10v-8" stroke="#a38d64" strokeWidth="2" />
      </g>
      {/* A living foreground: growth reaches beyond the little island. */}
      <g transform="translate(181 479)"><path d="M0 54C3 24 7 2 20-22" stroke="#65835c" strokeWidth="3" strokeLinecap="round" /><path d="M6 25C-25 25-26 3-21-7 1-5 9 8 6 25Z" fill="#829c70" /><path d="M9 10C7-15 21-29 36-28 39-8 28 4 9 10Z" fill="#a0b48a" /><path d="M2 44c-24 4-32-5-33-18 18-5 30 2 33 18Z" fill="#a6b88e" /></g>
      <g stroke="#6e855d" strokeWidth="1.5" strokeLinecap="round"><path d="m385 516 7-23m-4 13 13-9m-13 9-4-11M410 535l5-11m-2 5 8-1" /></g>
      <g fill="#c59f64"><circle cx="392" cy="491" r="4" /><circle cx="401" cy="496" r="3" /><circle cx="384" cy="494" r="3" /></g>
      <path d="M330 562c-41 14-91 6-97 34" stroke="#b5c3a1" strokeWidth="1.3" strokeDasharray="2 7" strokeLinecap="round" />
    </svg>
  );
}