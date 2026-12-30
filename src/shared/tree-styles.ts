/** An indented list with lines, one row per entry. */
import { css } from 'lit';

export const treeStyles = css`
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  ul ul {
    --indent: 20px;
    padding-left: var(--indent);
  }
  ul ul.deep {
    --indent: 0px;
  }
  li {
    position: relative;
  }
  /* The elbow leads from below the parent's chevron to this row. */
  ul ul > li::before {
    content: '';
    position: absolute;
    box-sizing: border-box;
    left: calc(14px - var(--indent));
    top: 0;
    height: 24px;
    width: calc(var(--indent) - 9px);
    border: solid var(--line);
    border-width: 0 0 2px 2px;
    border-bottom-left-radius: 10px;
    pointer-events: none;
  }
  ul ul > li:has(> .row:not(.parent))::before {
    width: calc(var(--indent) + 20px);
  }
  ul ul > li:not(:last-child)::after {
    content: '';
    position: absolute;
    left: calc(14px - var(--indent));
    top: 14px;
    bottom: 0;
    border-left: 2px solid var(--divider-color, #c7c7c7);
    pointer-events: none;
  }
  ul ul.deep > li::before,
  ul ul.deep > li::after {
    display: none;
  }
  li {
    --line: var(--divider-color, #c7c7c7);
  }
  li.good {
    --line: var(--success-color, #43a047);
  }
  li.weak {
    --line: var(--tc-warning);
  }
  li.poor {
    --line: var(--error-color, #db4437);
  }
  /* Aligned to the top, so that the lines meet the icon if a name takes two lines. */
  .row {
    display: flex;
    align-items: flex-start;
    min-height: 48px;
  }
  button {
    font: inherit;
    color: inherit;
    background: none;
    border: 0;
    padding: 0;
    cursor: pointer;
    border-radius: 8px;
  }
  .row.match .label {
    text-decoration: underline 2px var(--tc-accent);
    text-underline-offset: 3px;
  }
  .row.selected .label {
    font-weight: 700;
  }
  button:focus-visible {
    outline: 2px solid var(--tc-accent);
    outline-offset: -2px;
  }
  .chevron,
  .main {
    /* Keeps a row that is scrolled to clear of the header of the dashboard and of the bar at the
       bottom of the card. */
    scroll-margin: 72px 0;
  }
  .chevron {
    flex: 0 0 44px;
    height: 48px;
    /* The target stays 44 px wide but reaches into the empty indent. */
    margin-left: -8px;
    display: flex;
    align-items: center;
    justify-content: center;
    --mdc-icon-size: 18px;
  }
  .main {
    /* The background never changes, not even while a finger is on it. */
    -webkit-tap-highlight-color: transparent;
    flex: 1;
    min-width: 0;
    min-height: 48px;
    display: flex;
    align-items: flex-start;
    gap: 6px;
    text-align: left;
  }
  .icon {
    position: relative;
    flex: 0 0 32px;
    height: 32px;
    margin-top: 8px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: color-mix(in srgb, var(--primary-color, #03a9f4) 16%, transparent);
    --mdc-icon-size: 18px;
  }
  .level {
    position: absolute;
    right: -4px;
    bottom: -4px;
    min-width: 16px;
    box-sizing: border-box;
    padding: 0 3px;
    border-radius: 8px;
    font-size: 11px;
    line-height: 1.45;
    text-align: center;
    color: var(--primary-text-color, #212121);
    background-color: Canvas;
    background-image: var(--tc-surface);
    border: 1px solid var(--divider-color, #c7c7c7);
  }
  .text {
    padding: 6px 0;
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .name {
    display: flex;
    align-items: center;
    gap: 4px;
    line-height: 1.43;
  }
  .label {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
    hyphens: auto;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    column-gap: 8px;
    font-size: 12px;
    line-height: 1.34;
    color: var(--secondary-text-color, #5f6368);
    --mdc-icon-size: 14px;
  }
  .meta > span:not(.sr) {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    white-space: nowrap;
  }
  .warning {
    flex: none;
    color: var(--tc-warning);
    --mdc-icon-size: 16px;
  }
  /* Text and icon stay readable. The bars keep their colour, which would be too weak otherwise. */
  .faded .label,
  .dim .label {
    color: var(--secondary-text-color, #5f6368);
  }
  /* Not the whole circle, because the number of the level has to stay readable. */
  .faded .icon,
  .dim .icon {
    background: color-mix(in srgb, var(--primary-color, #03a9f4) 10%, transparent);
  }
  .faded .icon ha-icon,
  .dim .icon ha-icon {
    opacity: 0.6;
  }
  .link {
    flex: 0 0 auto;
    margin-top: 10px;
    min-width: 30px;
    margin-right: 4px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    font-size: 12px;
    line-height: 1.34;
  }
  .bars {
    display: flex;
    align-items: flex-end;
    gap: 2px;
    height: 12px;
  }
  .bars i {
    width: 4px;
    border-radius: 1px;
    background: var(--divider-color, #c7c7c7);
  }
  .bars i:nth-child(1) {
    height: 3px;
  }
  .bars i:nth-child(2) {
    height: 6px;
  }
  .bars i:nth-child(3) {
    height: 9px;
  }
  .bars i:nth-child(4) {
    height: 12px;
  }
  .link.good .bars i.on {
    background: var(--success-color, #43a047);
  }
  .link.weak .bars i.on {
    background: var(--tc-warning);
  }
  .link.poor .bars i.on {
    background: var(--error-color, #db4437);
  }
  @media (forced-colors: active) {
    .link .bars i {
      forced-color-adjust: none;
      background: Canvas;
    }
    .link .bars i.on:nth-child(n) {
      background: CanvasText;
    }
  }
  h3 {
    margin: 16px 8px 4px;
    font-size: 14px;
  }
  section p {
    margin: 0 8px 4px;
    font-size: 12px;
    color: var(--secondary-text-color, #5f6368);
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;
