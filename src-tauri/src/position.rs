/// True if the window rect overlaps some monitor by at least 50x50 px.
/// Monitors are (x, y, width, height) in physical pixels.
pub fn visible_on_any(pos: (i32, i32), size: (u32, u32), monitors: &[(i32, i32, u32, u32)]) -> bool {
  const MIN: i64 = 50;
  monitors.iter().any(|&(mx, my, mw, mh)| {
    let w = (pos.0 as i64 + size.0 as i64).min(mx as i64 + mw as i64) - (pos.0 as i64).max(mx as i64);
    let h = (pos.1 as i64 + size.1 as i64).min(my as i64 + mh as i64) - (pos.1 as i64).max(my as i64);
    w >= MIN && h >= MIN
  })
}

#[cfg(test)]
mod tests {
  use super::*;

  const M1: (i32, i32, u32, u32) = (0, 0, 1920, 1080);
  const M2: (i32, i32, u32, u32) = (-1920, 0, 1920, 1080);

  #[test]
  fn inside_primary() {
    assert!(visible_on_any((100, 100), (360, 300), &[M1]));
  }

  #[test]
  fn right_of_single_monitor() {
    assert!(!visible_on_any((2500, 100), (360, 300), &[M1]));
  }

  #[test]
  fn on_second_monitor_negative_x() {
    assert!(visible_on_any((-1500, 200), (360, 300), &[M1, M2]));
  }

  #[test]
  fn only_ten_px_overlap() {
    assert!(!visible_on_any((1910, 100), (360, 300), &[M1]));
  }
}
