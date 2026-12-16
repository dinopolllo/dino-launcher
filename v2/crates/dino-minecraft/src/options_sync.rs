//! Ajustes del juego compartidos entre packs (controles, FOV, sensibilidad, volúmenes…),
//! como el «sync» de la app de Modrinth: **por opción**, no el `options.txt` entero.
//!
//! Cada jugador tiene su almacén (`options/<uuid>.json`). Antes de lanzar, lo guardado se
//! escribe en el `options.txt` de la instancia y se deja al lado una copia base. No hay
//! nadie esperando a que el juego termine: en el siguiente arranque (de cualquier pack), lo
//! que difiera de esa base es lo que el jugador cambió, y vuelve al almacén. Así los
//! valores que trae un pack no pisan los del jugador, y un cuelgue no pierde nada.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use dino_core::schema::{write_atomic, Paths};
use serde::{Deserialize, Serialize};

/// La lista por defecto de Modrinth. Fuera quedan las que dependen de la máquina o del
/// pack (distancia de renderizado y simulación, mipmaps, entrada sin procesar…).
const SYNCED: [&str; 41] = [
    "fov",
    "graphicsMode",
    "graphicsPreset",
    "ao",
    "gamma",
    "guiScale",
    "particles",
    "renderClouds",
    "entityShadows",
    "bobView",
    "enableVsync",
    "fullscreen",
    "maxFps",
    "inactivityFpsLimit",
    "biomeBlendRadius",
    "prioritizeChunkUpdates",
    "attackIndicator",
    "reducedDebugInfo",
    "cutoutLeaves",
    "improvedTransparency",
    "vignette",
    "lang",
    "forceUnicodeFont",
    "japaneseGlyphVariants",
    "directionalAudio",
    "musicToast",
    "musicFrequency",
    "mouseSensitivity",
    "invertYMouse",
    "invertXMouse",
    "autoJump",
    "toggleCrouch",
    "toggleSprint",
    "toggleAttack",
    "toggleUse",
    "discrete_mouse_scroll",
    "mouseWheelSensitivity",
    "allowCursorChanges",
    "sprintWindow",
    "operatorItemsTab",
    "showSubtitles",
];

const BASE_FILE: &str = ".dino-sync.json";

pub fn is_synced(key: &str) -> bool {
    key.starts_with("key_") || key.starts_with("soundCategory_") || SYNCED.contains(&key)
}

type Values = BTreeMap<String, String>;

#[derive(Debug, Default, Serialize, Deserialize)]
struct Store {
    /// La línea `version:` (data version) del último archivo del que se aprendió algo.
    version: Option<String>,
    values: Values,
}

#[derive(Debug, Serialize, Deserialize)]
struct Base {
    uuid: String,
    values: Values,
}

fn store_path(paths: &Paths, uuid: &str) -> PathBuf {
    let name: String = uuid.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-').collect();
    paths.root.join("options").join(format!("{name}.json"))
}

fn load<T: serde::de::DeserializeOwned>(p: &Path) -> Option<T> {
    serde_json::from_slice(&std::fs::read(p).ok()?).ok()
}

fn save<T: Serialize>(p: &Path, v: &T) -> std::io::Result<()> {
    if let Some(dir) = p.parent() {
        std::fs::create_dir_all(dir)?;
    }
    write_atomic(p, &serde_json::to_vec_pretty(v)?)
}

fn read_options(p: &Path) -> Option<String> {
    Some(String::from_utf8_lossy(&std::fs::read(p).ok()?).into_owned())
}

fn parse(text: &str) -> Values {
    text.lines().filter_map(|l| l.split_once(':')).map(|(k, v)| (k.to_string(), v.to_string())).collect()
}

/// Hasta 1.12 las teclas eran números; desde 1.13, nombres. No se mezclan.
fn numeric(v: &str) -> bool {
    v.parse::<i32>().is_ok()
}

fn compatible(key: &str, value: &str, legacy_file: bool, current: Option<&str>) -> bool {
    if !key.starts_with("key_") {
        return true;
    }
    numeric(value) == current.map_or(legacy_file, numeric)
}

/// El texto de `options.txt` con los valores del almacén puestos encima.
fn merge(text: Option<&str>, store: &Store) -> Option<String> {
    let mut lines: Vec<String> = match text {
        Some(t) => t.lines().map(String::from).collect(),
        // Sin archivo solo se crea si se sabe la versión: sin ella el juego lo tomaría
        // por antiquísimo y lo «actualizaría» mal.
        None => vec![format!("version:{}", store.version.as_ref()?)],
    };
    let legacy = lines.iter().filter_map(|l| l.split_once(':')).any(|(k, v)| k.starts_with("key_") && numeric(v));
    let mut pending = store.values.clone();
    for line in &mut lines {
        let Some((k, v)) = line.split_once(':') else { continue };
        let Some(new) = pending.remove(k) else { continue };
        if compatible(k, &new, legacy, Some(v)) {
            *line = format!("{k}:{new}");
        }
    }
    for (k, v) in pending {
        if compatible(&k, &v, legacy, None) {
            lines.push(format!("{k}:{v}"));
        }
    }
    Some(lines.join("\n") + "\n")
}

/// Lo que cambió respecto a la base pasa al almacén. Lo que la base no tenía (lo escribió
/// el juego con sus valores de fábrica) solo rellena huecos: nunca pisa.
fn learn(store: &mut Store, base: &Values, text: &str) {
    let now = parse(text);
    for (k, v) in now.iter().filter(|(k, _)| is_synced(k)) {
        match base.get(k) {
            Some(old) if old != v => {
                store.values.insert(k.clone(), v.clone());
            }
            Some(_) => {}
            None => {
                store.values.entry(k.clone()).or_insert_with(|| v.clone());
            }
        }
    }
    if let Some(v) = now.get("version") {
        store.version = Some(v.clone());
    }
}

fn instance_ids(paths: &Paths) -> Vec<String> {
    std::fs::read_dir(paths.root.join("instances"))
        .map(|d| d.flatten().filter_map(|e| e.file_name().into_string().ok()).collect())
        .unwrap_or_default()
}

fn modified(p: &Path) -> Option<std::time::SystemTime> {
    std::fs::metadata(p).and_then(|m| m.modified()).ok()
}

/// Recoge lo cambiado en las instancias que quedaron pendientes, de la más antigua a la
/// más reciente.
fn harvest(paths: &Paths) -> std::io::Result<()> {
    let mut pending: Vec<_> = instance_ids(paths)
        .into_iter()
        .map(|id| (paths.instance_dir(&id).join(BASE_FILE), paths.game_dir(&id).join("options.txt")))
        .filter(|(base, _)| base.is_file())
        .collect();
    pending.sort_by_key(|(_, options)| modified(options));
    for (base_path, options) in pending {
        if let (Some(base), Some(text)) = (load::<Base>(&base_path), read_options(&options)) {
            let path = store_path(paths, &base.uuid);
            let mut store: Store = load(&path).unwrap_or_default();
            learn(&mut store, &base.values, &text);
            save(&path, &store)?;
        }
        std::fs::remove_file(base_path)?;
    }
    Ok(())
}

/// Un jugador sin almacén empieza con lo del `options.txt` que se tocó más recientemente:
/// ese es el de sus ajustes de verdad, no el que acaba de traer un pack nuevo.
fn seed(paths: &Paths) -> Store {
    let newest = instance_ids(paths)
        .into_iter()
        .map(|id| paths.game_dir(&id).join("options.txt"))
        .filter(|p| p.is_file())
        .max_by_key(|p| modified(p));
    let mut store = Store::default();
    if let Some(text) = newest.as_deref().and_then(read_options) {
        learn(&mut store, &Values::new(), &text);
    }
    store
}

/// Se llama justo antes de lanzar. `enabled` es la elección del jugador para este pack;
/// apagado, igualmente se recoge lo pendiente de otros.
pub fn prepare(paths: &Paths, uuid: &str, instance: &str, enabled: bool) -> std::io::Result<()> {
    harvest(paths)?;
    if !enabled {
        return Ok(());
    }
    let path = store_path(paths, uuid);
    let store = match load::<Store>(&path) {
        Some(s) => s,
        None => {
            let s = seed(paths);
            save(&path, &s)?;
            s
        }
    };
    let game = paths.game_dir(instance);
    let options = game.join("options.txt");
    let current = read_options(&options);
    let merged = merge(current.as_deref(), &store);
    if let Some(m) = &merged {
        if current.as_deref() != Some(m.as_str()) {
            std::fs::create_dir_all(&game)?;
            write_atomic(&options, m.as_bytes())?;
        }
    }
    let values = merged.or(current).map(|t| parse(&t)).unwrap_or_default();
    save(&paths.instance_dir(instance).join(BASE_FILE), &Base { uuid: uuid.into(), values })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn paths(name: &str) -> Paths {
        let root = std::env::temp_dir().join(format!("dino-sync-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&root);
        Paths { root }
    }

    fn put(p: &Paths, id: &str, text: &str) {
        std::fs::create_dir_all(p.game_dir(id)).unwrap();
        std::fs::write(p.game_dir(id).join("options.txt"), text).unwrap();
    }

    fn get(p: &Paths, id: &str) -> Values {
        parse(&std::fs::read_to_string(p.game_dir(id).join("options.txt")).unwrap())
    }

    #[test]
    fn lo_que_cambia_en_un_pack_llega_al_otro_sin_pisar_lo_que_no_se_comparte() {
        let p = paths("ida");
        put(&p, "a", "version:4000\nfov:0.5\nmouseSensitivity:0.2\nrenderDistance:8\n");
        prepare(&p, "u", "a", true).unwrap();
        put(&p, "a", "version:4000\nfov:0.9\nmouseSensitivity:0.2\nrenderDistance:8\n");
        std::fs::create_dir_all(p.instance_dir("b")).unwrap();
        // El pack b trae sus propios valores: ganan los del jugador salvo en lo suyo.
        put(&p, "b", "version:4000\nfov:0.0\nmouseSensitivity:0.5\nrenderDistance:32\n");
        prepare(&p, "u", "b", true).unwrap();
        let b = get(&p, "b");
        assert_eq!((b["fov"].as_str(), b["mouseSensitivity"].as_str()), ("0.9", "0.2"));
        assert_eq!(b["renderDistance"], "32");
        let _ = std::fs::remove_dir_all(&p.root);
    }

    #[test]
    fn un_pack_nuevo_sin_archivo_recibe_los_ajustes_y_sus_valores_de_fabrica_no_pisan() {
        let p = paths("nuevo");
        put(&p, "a", "version:4000\nkey_key.jump:key.keyboard.j\n");
        prepare(&p, "u", "a", true).unwrap();
        prepare(&p, "u", "b", true).unwrap();
        assert_eq!(get(&p, "b")["key_key.jump"], "key.keyboard.j");
        // El juego completa el archivo al arrancar.
        put(&p, "b", "version:4000\nkey_key.jump:key.keyboard.j\nfov:0.0\n");
        prepare(&p, "u", "a", true).unwrap();
        assert_eq!(get(&p, "a")["key_key.jump"], "key.keyboard.j");
        let _ = std::fs::remove_dir_all(&p.root);
    }

    #[test]
    fn las_teclas_de_versiones_antiguas_no_se_mezclan_y_apagado_no_toca_nada() {
        let store = Store {
            version: Some("4000".into()),
            values: [("key_key.jump".to_string(), "key.keyboard.space".to_string())].into(),
        };
        assert_eq!(merge(Some("key_key.jump:57\n"), &store).unwrap(), "key_key.jump:57\n");
        assert_eq!(merge(Some("key_key.forward:17\n"), &store).unwrap(), "key_key.forward:17\n");
        let p = paths("off");
        put(&p, "a", "fov:0.5\n");
        prepare(&p, "u", "a", false).unwrap();
        assert!(!p.instance_dir("a").join(BASE_FILE).exists());
        let _ = std::fs::remove_dir_all(&p.root);
    }

    #[test]
    fn cada_jugador_tiene_su_almacen() {
        let p = paths("dos");
        assert_ne!(store_path(&p, "ana"), store_path(&p, "beto"));
        assert_eq!(store_path(&p, "../x").parent(), store_path(&p, "x").parent());
    }
}
