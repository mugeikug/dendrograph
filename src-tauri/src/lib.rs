/// Office's own clipboard format for copied shapes: a zip package of DrawingML that
/// Word pastes back as native, ungroupable shapes. Built on the JS side (src/export/gvml.ts).
#[cfg(windows)]
const GVML_FORMAT: &str = "Art::GVML ClipFormat";

/// Replaces the clipboard contents with the given GVML package.
#[cfg(windows)]
#[tauri::command]
fn copy_gvml_to_clipboard(data: Vec<u8>) -> Result<(), String> {
  use clipboard_win::{raw, Clipboard};
  let format = raw::register_format(GVML_FORMAT).ok_or("クリップボード形式を登録できませんでした")?;
  // Another process may briefly hold the clipboard open; retry for up to ~1s.
  let _clip = Clipboard::new_attempts(10).map_err(|e| format!("クリップボードを開けませんでした: {e}"))?;
  raw::empty().map_err(|e| format!("クリップボードを空にできませんでした: {e}"))?;
  raw::set_without_clear(format.get(), &data).map_err(|e| format!("クリップボードに書き込めませんでした: {e}"))?;
  Ok(())
}

/// The same package under Office for Mac's pasteboard type name for it. Reported by
/// developers who write it themselves (PowerPoint/Word for Mac 16.x); not documented
/// by Microsoft. If Word ignores it, the UI's fallback is the .docx export.
#[cfg(target_os = "macos")]
const GVML_PASTEBOARD_TYPE: &str = "com.microsoft.Art--GVML-ClipFormat";

#[cfg(target_os = "macos")]
#[tauri::command]
#[allow(unused_unsafe)]
fn copy_gvml_to_clipboard(data: Vec<u8>) -> Result<(), String> {
  use objc2_app_kit::NSPasteboard;
  use objc2_foundation::{NSData, NSString};
  let ok = unsafe {
    let pasteboard = NSPasteboard::generalPasteboard();
    pasteboard.clearContents();
    let bytes = NSData::with_bytes(&data);
    let kind = NSString::from_str(GVML_PASTEBOARD_TYPE);
    pasteboard.setData_forType(Some(&bytes), &kind)
  };
  if ok { Ok(()) } else { Err("クリップボードに書き込めませんでした。".into()) }
}

#[cfg(not(any(windows, target_os = "macos")))]
#[tauri::command]
fn copy_gvml_to_clipboard(_data: Vec<u8>) -> Result<(), String> {
  Err("この環境ではWord用のコピーに対応していません。".into())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_opener::init())
    .invoke_handler(tauri::generate_handler![copy_gvml_to_clipboard])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
