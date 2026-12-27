use wasm_bindgen::prelude::wasm_bindgen;
use super::MAX_VALUE;

const PERCENT: f32 = 100.0;
const MIDPOINT: f32 = 0.5;
const MASK_ERROR: &str = "mask";

fn combine(mut base: Vec<f32>, flipped: &[f32]) -> Result<Vec<f32>, String>
{
    if flipped.is_empty()
    {
        return Ok(base);
    }
    if base.len() != flipped.len()
    {
        return Err(MASK_ERROR.into());
    }
    base.iter_mut().zip(flipped).for_each(|(value, reverse)| *value = (*value + reverse) * MIDPOINT);
    Ok(base)
}

fn bounds((low, high): (f32, f32), value: &f32) -> Result<(f32, f32), String>
{
    if !value.is_finite()
    {
        return Err(MASK_ERROR.into());
    }
    Ok((low.min(*value), high.max(*value)))
}

fn range(values: &[f32]) -> Result<(f32, f32), String>
{
    values.iter().try_fold((f32::INFINITY, f32::NEG_INFINITY), bounds)
}

fn stretch(value: f32, (low, high): (f32, f32)) -> f32
{
    if high - low <= f32::EPSILON
    {
        return value;
    }
    (value - low) / (high - low)
}

fn alpha(value: f32, threshold: f32, span: f32) -> u8
{
    (((value - threshold) / span + MIDPOINT).clamp(0.0, 1.0) * MAX_VALUE).round() as u8
}

fn render(values: &[f32], levels: (f32, f32), threshold: f32, span: f32) -> Vec<u8>
{
    values.iter().map(|value| alpha(stretch(*value, levels), threshold, span)).collect()
}

fn quantize(values: Vec<f32>, threshold: u8, softness: u8) -> Result<Vec<u8>, String>
{
    Ok(render(&values, range(&values)?, threshold as f32 / PERCENT, softness.max(1) as f32 / PERCENT))
}

#[wasm_bindgen]
pub fn opacity(base: Vec<f32>, flipped: &[f32], threshold: u8, softness: u8) -> Result<Vec<u8>, String>
{
    quantize(combine(base, flipped)?, threshold, softness)
}

fn probability(value: f32, sigmoid: bool) -> f32
{
    if sigmoid
    {
        return 1.0 / (1.0 + (-value).exp());
    }
    value.clamp(0.0, 1.0)
}

fn project(values: Vec<f32>, threshold: u8, softness: u8, sigmoid: bool) -> Result<Vec<u8>, String>
{
    range(&values)?;
    Ok(values.into_iter().map(|value| alpha(probability(value, sigmoid), threshold as f32 / PERCENT, softness.max(1) as f32 / PERCENT)).collect())
}

#[wasm_bindgen]
pub fn absolute(base: Vec<f32>, flipped: &[f32], threshold: u8, softness: u8, sigmoid: bool) -> Result<Vec<u8>, String>
{
    project(combine(base, flipped)?, threshold, softness, sigmoid)
}
