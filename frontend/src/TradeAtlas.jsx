import { useId } from 'react'

// A dotted, schematic projection for the demo trade corridors.
export default function TradeAtlas() {
  const dots = useId()
  const routes = [
    [122, 134, 328, 99, 14],
    [122, 134, 185, 238, 133],
    [185, 238, 366, 202, 119],
    [328, 99, 449, 168, 73],
    [366, 202, 449, 168, 133],
    [449, 168, 554, 124, 82],
    [449, 168, 548, 278, 154],
    [554, 124, 548, 278, 180],
  ]
  return <svg viewBox="0 0 640 360" className="atlas" aria-hidden="true">
    <defs>
      <pattern id={dots} width="5" height="5" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.6" fill="currentColor"/>
      </pattern>
    </defs>
    <path fill={'url(#'+dots+')'} d="M15 74 55 47 85 54 128 32 164 45 164 66 144 77 161 92 185 61 209 89 196 112 162 119 143 148 147 164 134 148 111 158 135 189 105 169 72 126 66 83 34 99Z
      M112 30 173 14 197 32 166 41Z M198 26 270 11 253 55 223 79 211 52Z
      M137 192 159 177 187 186 205 206 235 218 215 255 198 263 173 326 160 296 161 253 134 219Z
      M277 169 306 127 351 128 377 155 403 184 382 211 385 242 357 280 337 280 324 231 328 211 288 207Z
      M295 129 297 113 322 102 327 81 355 50 372 56 358 89 378 79 375 61 429 37 451 43 497 24 551 41 610 46 626 65 586 73 566 101 548 92 531 125 544 142 519 165 497 167 506 202 483 182 474 161 450 200 432 156 412 149 422 169 391 184 368 136 351 114 335 126 323 112Z
      M301 102 294 82 307 95Z M544 146 563 109 562 135Z M401 231 406 250 395 266Z
      M471 200 505 223 523 201 540 239 502 233Z M537 187 548 213 536 205Z
      M502 277 534 255 549 263 563 245 583 289 561 316 539 297 501 305Z M597 326 620 303 612 323Z"/>
    <g fill="none" stroke="var(--brand)" strokeWidth="1.6">
      {routes.map(([x,y,u,v,h],i)=><path key={i} stroke={i%3===0 ? "var(--sky)" : "var(--brand)"} d={`M${x} ${y} Q${(x+u)/2+18} ${h} ${u} ${v}`}/>)}
    </g>
    {routes.slice(0,7).map(([x,y],i)=><g key={i} transform={`translate(${x} ${y})`}>
      <circle r="13" fill="var(--brand)" opacity=".18"/>
      <circle r="5" fill="var(--brand)" stroke="var(--panel)" strokeWidth="2"/>
    </g>)}
    <circle cx="548" cy="278" r="5" fill="var(--brand)"/>
  </svg>
}
