use std::{thread, time::Duration};
use tauri::{AppHandle, Emitter};

/// Tauri has no event for monitors coming and going, so compare the list every
/// two seconds. When it changes, every note checks it's still reachable (and
/// goes home if its monitor is back).
pub fn watch(app: AppHandle) {
  thread::spawn(move || {
    let mut last = layout(&app);
    loop {
      thread::sleep(Duration::from_secs(2));
      let now = layout(&app);
      if now != last {
        last = now;
        if let Err(error) = app.emit("monitors:changed", ()) {
          log::warn!("Couldn't announce a monitor change: {error}");
        }
      }
    }
  });
}

/// Each monitor's work area and scale, as numbers that can be compared.
fn layout(app: &AppHandle) -> Vec<(i32, i32, u32, u32, u64)> {
  app
    .available_monitors()
    .unwrap_or_default()
    .iter()
    .map(|monitor| {
      let area = monitor.work_area();
      (
        area.position.x,
        area.position.y,
        area.size.width,
        area.size.height,
        monitor.scale_factor().to_bits(),
      )
    })
    .collect()
}
