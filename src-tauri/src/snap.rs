//! Snapping (R-11): where a dragged note's paper lines up with the other
//! notes and the screen's edge. Physical pixels; the window code turns
//! window rects into papers before asking.

// Nothing calls this until the window code lands (the next commit).
#![allow(dead_code)]
// Snapping is Windows only, so on macOS nothing calls it.
#![cfg_attr(not(windows), allow(dead_code))]

/// The gap between two papers, and between a paper and the screen's edge;
/// how near an edge has to be to snap; a note window's transparent margin.
/// Logical pixels.
pub const GAP: f64 = 8.0;
pub const REACH: f64 = 10.0;
pub const MARGIN: f64 = 8.0;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Edges {
  pub left: i32,
  pub top: i32,
  pub right: i32,
  pub bottom: i32,
}

/// The smallest of `moves` within `reach`, or 0.
fn nearest(moves: impl Iterator<Item = i32>, reach: i32) -> i32 {
  moves
    .filter(|by| by.abs() <= reach)
    .min_by_key(|by| by.abs())
    .unwrap_or(0)
}

/// How far to move `moving` so it snaps: beside another paper (`gap` apart),
/// lined up with one, or `gap` in from the screen's edge. Each axis on its
/// own, and only papers near on the other axis count.
pub fn nudge(moving: Edges, others: &[Edges], area: Edges, gap: i32, reach: i32) -> (i32, i32) {
  let near = gap + reach;
  let level = others
    .iter()
    .filter(|o| moving.top < o.bottom + near && moving.bottom > o.top - near);
  let stacked = others
    .iter()
    .filter(|o| moving.left < o.right + near && moving.right > o.left - near);

  let dx = nearest(
    level
      .flat_map(|o| {
        [
          o.right + gap - moving.left,
          o.left - gap - moving.right,
          o.left - moving.left,
          o.right - moving.right,
        ]
      })
      .chain([
        area.left + gap - moving.left,
        area.right - gap - moving.right,
      ]),
    reach,
  );
  let dy = nearest(
    stacked
      .flat_map(|o| {
        [
          o.bottom + gap - moving.top,
          o.top - gap - moving.bottom,
          o.top - moving.top,
          o.bottom - moving.bottom,
        ]
      })
      .chain([
        area.top + gap - moving.top,
        area.bottom - gap - moving.bottom,
      ]),
    reach,
  );
  (dx, dy)
}

#[cfg(test)]
mod tests {
  use super::*;

  const AREA: Edges = Edges {
    left: 0,
    top: 0,
    right: 1920,
    bottom: 1040,
  };
  const OTHER: Edges = Edges {
    left: 1000,
    top: 100,
    right: 1260,
    bottom: 360,
  };

  /// A 260px paper with its top left corner at (x, y).
  fn paper(x: i32, y: i32) -> Edges {
    Edges {
      left: x,
      top: y,
      right: x + 260,
      bottom: y + 260,
    }
  }

  fn snap(moving: Edges, others: &[Edges]) -> (i32, i32) {
    nudge(moving, others, AREA, 8, 10)
  }

  #[test]
  fn sits_beside_another_note_8px_apart() {
    // Right of it, left of it, below it, above it: each 5px short.
    assert_eq!(snap(paper(1263, 100), &[OTHER]), (5, 0));
    assert_eq!(snap(paper(737, 100), &[OTHER]), (-5, 0));
    assert_eq!(snap(paper(1000, 363), &[OTHER]), (0, 5));
    assert_eq!(snap(paper(1000, -163), &[OTHER]), (0, -5));
  }

  #[test]
  fn lines_up_with_another_note() {
    // Beside it, 6px low: the gap and the tops at once.
    assert_eq!(snap(paper(1265, 106), &[OTHER]), (3, -6));
    // Under it, 4px right: lefts together, and the gap.
    assert_eq!(snap(paper(1004, 372), &[OTHER]), (-4, -4));
  }

  #[test]
  fn sits_8px_in_from_the_screens_edge() {
    assert_eq!(snap(paper(1647, 500), &[]), (5, 0));
    assert_eq!(snap(paper(3, 500), &[]), (5, 0));
    assert_eq!(snap(paper(500, 775), &[]), (0, -3));
  }

  #[test]
  fn lets_go_past_10px() {
    assert_eq!(snap(paper(1279, 500), &[OTHER]), (0, 0));
    assert_eq!(snap(paper(1271, 111), &[OTHER]), (-3, 0));
  }

  #[test]
  fn a_note_far_away_on_the_other_axis_doesnt_count() {
    // 300px below it: lefts stay apart.
    let below = paper(1004, 660);
    assert_eq!(snap(below, &[OTHER]), (0, 0));
  }

  #[test]
  fn the_nearer_edge_wins() {
    let near = Edges {
      left: 1270,
      top: 100,
      right: 1530,
      bottom: 360,
    };
    // Left edge 1275: 7px from the gap beside OTHER, 5px from near's left.
    assert_eq!(snap(paper(1275, 100), &[OTHER, near]), (-5, 0));
  }
}
