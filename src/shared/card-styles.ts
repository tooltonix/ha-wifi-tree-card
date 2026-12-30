/** Colours made from the theme, the header, messages and the bar at the bottom. */
import { css } from 'lit';

export const cardStyles = css`  :host {
    display: block;
    /* The colours of the theme alone are too weak for thin shapes, in particular orange on
       white. A part of the text colour makes them darker in light themes and lighter in dark
       ones. */
    --tc-accent: color-mix(
      in srgb,
      var(--primary-color, #03a9f4) 75%,
      var(--primary-text-color, #212121)
    );
    --tc-warning: color-mix(
      in srgb,
      var(--warning-color, #ffa600) 70%,
      var(--primary-text-color, #212121)
    );
    /* Some themes have translucent cards. What lies on top of something else puts the page
       colour below the card colour, and Canvas below both, so that nothing shines through. */
    --tc-page: linear-gradient(
      var(--primary-background-color, #fafafa),
      var(--primary-background-color, #fafafa)
    );
    --tc-surface: linear-gradient(
        var(--card-background-color, #fff),
        var(--card-background-color, #fff)
      ),
      var(--tc-page);
    /* The same variable as the dialogs of Home Assistant. */
    --tc-dialog: linear-gradient(
        var(--ha-dialog-surface-background, var(--card-background-color, #fff)),
        var(--ha-dialog-surface-background, var(--card-background-color, #fff))
      ),
      var(--tc-page);
  }
  /* Forced colours replace colours, but not images. */
  @media (forced-colors: active) {
    :host {
      --tc-surface: none;
      --tc-dialog: none;
    }
  }
  ha-card {
    display: block;
    padding: 8px;
    /* Not hidden: that would keep the selection bar from sticking. */
    overflow: clip;
    color: var(--primary-text-color, #212121);
  }
  header {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 0 8px 8px;
  }
  .heading {
    flex: 1;
    min-width: 0;
  }
  h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 500;
    line-height: 1.4;
  }
  .time {
    font-size: 12px;
    color: var(--secondary-text-color, #5f6368);
  }
  .tools {
    display: flex;
    gap: 8px;
  }
  .tool {
    position: relative;
  }
  .tool button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--primary-color, #03a9f4) 16%, transparent);
  }
  .tool .open-problems {
    background: color-mix(in srgb, var(--warning-color, #ffa600) 24%, transparent);
  }
  /* Outside, because the ring of an active button is inside. */
  .tool button:focus-visible {
    outline-offset: 2px;
  }
  .tool .on {
    box-shadow: inset 0 0 0 2px var(--tc-accent);
  }
  .tool .open-problems.on {
    box-shadow: inset 0 0 0 2px var(--tc-warning);
  }
  .badge {
    position: absolute;
    pointer-events: none;
    top: -4px;
    right: -4px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 20px;
    min-height: 20px;
    padding: 0 5px;
    border-radius: 10px;
    font-size: 12px;
    font-weight: 500;
    line-height: 1;
    color: var(--primary-background-color, #fafafa);
    background: var(--primary-text-color, #212121);
  }
  /* Also readable if the theme makes the page translucent. */
  @supports (color: rgb(from red r g b / 1)) {
    .badge {
      color: rgb(from var(--primary-background-color, #fafafa) r g b / 1);
    }
  }
  .message {
    display: flex;
    gap: 8px;
    margin: 8px;
    font-size: 13px;
    line-height: 1.385;
    --mdc-icon-size: 18px;
  }
  .message ha-icon {
    flex: none;
  }
  .warn ha-icon {
    color: var(--tc-warning);
  }
  .selection {
    position: sticky;
    bottom: 8px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin: 8px;
    padding: 0 0 0 12px;
    border-radius: 12px;
    border: 1px solid var(--divider-color, #c7c7c7);
    background-color: Canvas;
    background-image: var(--tc-surface);
    font-size: 13px;
    line-height: 1.385;
  }
  .selection span {
    /* The buttons move to a second line before the text gets narrower than this. */
    flex: 1 1 9em;
    min-width: 0;
    padding: 4px 0;
    overflow-wrap: anywhere;
  }
  .selection button {
    min-width: 44px;
    min-height: 44px;
    padding: 0 12px;
    font-weight: 500;
  }
  .empty {
    padding: 8px;
    /* For long entity IDs. */
    overflow-wrap: anywhere;
  }
  /* A phone held sideways or 400 % zoom: the bar would cover too much of the list. */
  @media (max-height: 400px) {
    .selection {
      position: static;
    }
  }
  /* Backgrounds and shadows are gone, so borders and outlines take over. */
  @media (forced-colors: active) {
    .tool button,
    .badge {
      border: 1px solid ButtonBorder;
    }
    .tool .on {
      border: 3px solid Highlight;
    }
  }
`;
