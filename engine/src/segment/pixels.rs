use super::{BATCH, CHANNELS, MAX_VALUE, RGBA};

const MEAN: [f32; CHANNELS] = [0.485, 0.456, 0.406];
const DEVIATION: [f32; CHANNELS] = [0.229, 0.224, 0.225];
const IMAGENET: u8 = 0;
const UNIT: u8 = 1;
const SIGNED: u8 = 2;
const CUSTOM: u8 = 3;
const SIGNED_SPAN: f32 = 2.0;

pub struct Transform
{
    interleaved: bool,
    bgr: bool,
    mean: [f32; CHANNELS],
    deviation: [f32; CHANNELS]
}

fn peak(rgba: &[u8]) -> f32
{
    rgba.as_chunks::<RGBA>().0.iter().flat_map(|pixel| &pixel[..CHANNELS]).copied().fold(1, u8::max) as f32
}

fn allocate(mut buffer: Vec<f32>, size: usize) -> Result<Vec<f32>, String>
{
    buffer.try_reserve_exact(size).map_err(|_| "memory".to_owned())?;
    Ok(buffer)
}

pub fn orient(mut values: Vec<f32>, width: usize, reflected: bool) -> Vec<f32>
{
    if reflected
    {
        values.chunks_exact_mut(width).for_each(<[f32]>::reverse);
    }
    values
}

impl Transform
{
    pub fn new(interleaved: bool) -> Self
    {
        Self { interleaved, bgr: false, mean: MEAN, deviation: DEVIATION }
    }

    pub fn configure(&mut self, bgr: bool, mean: &[f32], deviation: &[f32]) -> Result<(), String>
    {
        match (mean, deviation)
        {
            ([r, g, b], [x, y, z]) if deviation.iter().all(|value| *value > 0.0) =>
            {
                self.mean = [*r, *g, *b];
                self.deviation = [*x, *y, *z];
                self.bgr = bgr;
                Ok(())
            }
            _ => Err("normalization".into())
        }
    }

    pub fn layout(&self, width: usize, height: usize) -> [usize; 4]
    {
        if self.interleaved
        {
            return [BATCH, height, width, CHANNELS];
        }
        [BATCH, CHANNELS, height, width]
    }

    fn scale(&self, mode: u8, channel: usize, peak: f32) -> (f32, f32)
    {
        match mode
        {
            IMAGENET => (1.0 / (peak * DEVIATION[channel]), -MEAN[channel] / DEVIATION[channel]),
            UNIT => (1.0 / MAX_VALUE, 0.0),
            SIGNED => (SIGNED_SPAN / MAX_VALUE, -1.0),
            _ => (1.0 / (MAX_VALUE * self.deviation[channel]), -self.mean[channel] / self.deviation[channel])
        }
    }

    fn source(&self, channel: usize) -> usize
    {
        if self.bgr
        {
            return CHANNELS - 1 - channel;
        }
        channel
    }

    fn plane(&self, rgba: &[u8], channel: usize, (gain, shift): (f32, f32), rgb: &mut Vec<f32>)
    {
        rgb.extend(rgba.as_chunks::<RGBA>().0.iter().map(|pixel| pixel[self.source(channel)] as f32 * gain + shift));
    }

    fn pack(&self, rgba: &[u8], mode: u8, peak: f32, mut rgb: Vec<f32>) -> Vec<f32>
    {
        for channel in 0..CHANNELS
        {
            self.plane(rgba, channel, self.scale(mode, channel, peak), &mut rgb);
        }
        rgb
    }

    fn arrange(&self, values: Vec<f32>) -> Vec<f32>
    {
        if self.interleaved
        {
            return interleave(&values, values.len() / CHANNELS);
        }
        values
    }

    pub fn channels(&self, rgba: &[u8], width: usize, mode: u8, reflected: bool) -> Result<Vec<f32>, String>
    {
        if mode > CUSTOM
        {
            return Err("normalization".into());
        }
        allocate(Vec::new(), rgba.len() / RGBA * CHANNELS).map(|buffer| self.arrange(orient(self.pack(rgba, mode, peak(rgba), buffer), width, reflected)))
    }
}

fn interleave(values: &[f32], stride: usize) -> Vec<f32>
{
    (0..stride).flat_map(|index| [values[index], values[index + stride], values[index + 2 * stride]]).collect()
}

#[cfg(test)]
#[path = "../../../tests/unit/engine/allocation.rs"]
mod allocation;
