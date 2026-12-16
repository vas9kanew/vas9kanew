import React from "react";
import type { Food } from "../shared/food.js";

const servings: Partial<Record<Food, React.ReactNode>> = {
  chocolate: (
    <g transform="rotate(-18 32 28)">
      <rect x="13" y="17" width="38" height="25" rx="3" fill="#55291e" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect
          key={i}
          x={15 + (i % 3) * 12}
          y={17 + Math.floor(i / 3) * 11}
          width="10"
          height="9"
          rx="2"
          fill="#995134"
          stroke="#713922"
        />
      ))}
    </g>
  ),
  latte: (
    <>
      <circle
        cx="48"
        cy="25"
        r="7"
        stroke="#b2774e"
        strokeWidth="4"
        fill="none"
      />
      <path d="M14 19h33q0 22-16 22T14 19" fill="#27766c" />
      <ellipse
        cx="30"
        cy="19"
        rx="17"
        ry="10"
        fill="#bb7345"
        stroke="#fff0cf"
        strokeWidth="3"
      />
      <path fill="#fff3d5" d="M30 25Q15 14 26 15L30 17Q37 11 39 17Z" />
    </>
  ),
  omelette: (
    <>
      <path fill="#e38c22" d="M8 34Q30 0 56 29Q43 51 8 34" />
      <path fill="#ffce47" d="M8 32Q30 0 56 28Q43 43 8 32" />
      <path fill="#fff39b" d="M15 29Q29 10 44 22Q28 18 15 29" />
    </>
  ),
  fish: (
    <>
      <ellipse cx="29" cy="29" rx="19" ry="12" fill="#fff9dc" />
      <g transform="rotate(-20 32 29)">
        <rect x="12" y="23" width="40" height="16" rx="7" fill="#b85334" />
        <rect x="12" y="20" width="40" height="15" rx="7" fill="#fa8b64" />
        <path
          d="M20 22l5 10m3-10 5 10m3-10 5 10"
          stroke="#ffd2a4"
          strokeWidth="3"
        />
      </g>
    </>
  ),
  nuts: (
    <>
      {[
        [22, 23, 32],
        [39, 22, -38],
        [17, 34, 55],
        [31, 36, -20],
        [46, 33, 22],
      ].map(([x, y, r]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${r})`}>
          <ellipse rx="6" ry="9" fill="#ac572b" />
          <ellipse cy="-2" rx="5" ry="7" fill="#e39a50" />
          <path
            d="M0 -6Q-3 -2 0 3"
            stroke="#b36227"
            strokeWidth="2"
            fill="none"
          />
        </g>
      ))}
    </>
  ),
};
const colors: Partial<Record<Food, string[]>> = {
  soup: ["#edb551", "#fa7d34", "#ffea9b", "#65a04d"],
  oats: ["#dfb977", "#ffdea2", "#f6d292", "#e8c280"],
  seaweed: ["#348058", "#66ac57", "#21674a", "#9bc646"],
  vegetables: ["#ef782c", "#bf4532", "#fcc642", "#66a44a"],
  berries: ["#b92843", "#574e92", "#eb4355", "#424c7b"],
};
export function Dish({ id }: { id: Food }) {
  const palette = colors[id];
  return (
    <svg className="dish" viewBox="0 0 64 58" aria-hidden="true">
      <ellipse cx="32" cy="37" rx="28" ry="15" fill="#70401a24" />
      <ellipse cx="32" cy="32" rx="29" ry="17" fill="#b0cfc6" />
      <ellipse cx="32" cy="29" rx="29" ry="17" fill="#fff" />
      <ellipse cx="32" cy="29" rx="23" ry="13" fill="#e1e9de" />
      {palette ? (
        <>
          <ellipse cx="32" cy="29" rx="23" ry="13" fill={palette[0]} />
          {Array.from({ length: 19 }, (_, i) => {
            const x = 32 + Math.sin(i * 2.4) * Math.sqrt(i) * 4.4,
              y = 26 + Math.cos(i * 2.4) * Math.sqrt(i) * 2.5;
            return (
              <g key={i} transform={`translate(${x} ${y}) rotate(${i * 42})`}>
                <ellipse
                  rx={id === "seaweed" ? 8 : 5}
                  ry={id === "seaweed" ? 3 : 5}
                  fill={palette[i % 4]}
                />
                <circle cx="-1" cy="-2" r="1.4" fill="#fff6" />
              </g>
            );
          })}
          <path d="M4 30Q32 49 60 30Q56 52 32 52Q8 52 4 30" fill="#52988d" />
          <path
            d="M6 31Q32 47 58 31"
            stroke="#c9f1dc"
            strokeWidth="3"
            fill="none"
          />
          {id === "oats" && (
            <>
              <circle cx="24" cy="22" r="5" fill="#ce414d" />
              <circle cx="33" cy="27" r="4" fill="#524e79" />
            </>
          )}
        </>
      ) : (
        servings[id]
      )}
      <path
        d="M33 21Q20 21 22 11Q33 10 33 21Q34 9 44 12Q42 21 33 21"
        fill="#52913d"
      />
    </svg>
  );
}
