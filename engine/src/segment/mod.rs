pub mod graph;
pub mod matte;
mod pixels;
mod output;

const CHANNELS: usize = 3;
const RGBA: usize = 4;
const DEFAULT_SIDE: usize = 320;
const BATCH: usize = 1;
const MAX_VALUE: f32 = u8::MAX as f32;
