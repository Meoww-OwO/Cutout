use super::{CHANNELS, MAX_VALUE, RGBA};

const MEAN: [f32; CHANNELS] = [0.485, 0.456, 0.406];
const DEVIATION: [f32; CHANNELS] = [0.229, 0.224, 0.225];
const IMAGENET: u8 = 0;
const UNIT: u8 = 1;
const SIGNED: u8 = 2;
const SIGNED_SPAN: f32 = 2.0;

fn peak(rgba: &[u8]) -> f32
{
    rgba.as_chunks::<RGBA>().0.iter().flat_map(|pixel| &pixel[..CHANNELS]).copied().fold(1, u8::max) as f32
}

fn scale(mode: u8, channel: usize, peak: f32) -> (f32, f32)
{
    match mode
    {
        IMAGENET => (1.0 / (peak * DEVIATION[channel]), -MEAN[channel] / DEVIATION[channel]),
        UNIT => (1.0 / MAX_VALUE, 0.0),
        _ => (SIGNED_SPAN / MAX_VALUE, -1.0)
    }
}

fn plane(rgba: &[u8], channel: usize, (gain, shift): (f32, f32)) -> impl Iterator<Item = f32> + '_
{
    rgba.as_chunks::<RGBA>().0.iter().map(move |pixel| pixel[channel] as f32 * gain + shift)
}

fn allocate(mut buffer: Vec<f32>, size: usize) -> Result<Vec<f32>, String>
{
    buffer.try_reserve_exact(size).map_err(|_| "memory".to_owned())?;
    Ok(buffer)
}

fn pack(rgba: &[u8], mode: u8, peak: f32, mut rgb: Vec<f32>) -> Vec<f32>
{
    for channel in 0..CHANNELS
    {
        rgb.extend(plane(rgba, channel, scale(mode, channel, peak)));
    }
    rgb
}

pub fn channels(rgba: &[u8], width: usize, mode: u8, reflected: bool) -> Result<Vec<f32>, String>
{
    if mode > SIGNED
    {
        return Err("normalization".into());
    }
    allocate(Vec::new(), rgba.len() / RGBA * CHANNELS).map(|buffer| orient(pack(rgba, mode, peak(rgba), buffer), width, reflected))
}

pub fn orient(mut values: Vec<f32>, width: usize, reflected: bool) -> Vec<f32>
{
    if reflected
    {
        values.chunks_exact_mut(width).for_each(<[f32]>::reverse);
    }
    values
}

#[cfg(test)]
#[path = "../../../tests/unit/engine/allocation.rs"]
mod allocation;
