use rten::{Dimension, Model, ValueView};
use wasm_bindgen::prelude::wasm_bindgen;
use super::{BATCH, CHANNELS, DEFAULT_SIDE, MAX_SIDE, RGBA, pixels};

const FORMAT_ERROR: &str = "onnx";
const SHAPE_ERROR: &str = "shape";
const PIXEL_ERROR: &str = "pixels";
const RUN_ERROR: &str = "inference";
const INPUT: usize = 0;
const ONE_MASK: usize = 1;

#[wasm_bindgen]
pub struct Segmenter
{
    model: Model,
    width: usize,
    height: usize
}

fn dimension(size: &Dimension, fallback: usize) -> usize
{
    match size
    {
        Dimension::Fixed(value) => *value,
        Dimension::Symbolic(_) => fallback
    }
}

fn geometry(shape: &[Dimension]) -> Result<(usize, usize), String>
{
    match shape
    {
        [batch, channels, height, width] => bounded([dimension(batch, BATCH), dimension(channels, CHANNELS), dimension(height, DEFAULT_SIDE), dimension(width, DEFAULT_SIDE)]),
        _ => Err(SHAPE_ERROR.into())
    }
}

fn bounded(shape: [usize; 4]) -> Result<(usize, usize), String>
{
    match shape
    {
        [BATCH, CHANNELS, height @ 1..=MAX_SIDE, width @ 1..=MAX_SIDE] => Ok((width, height)),
        _ => Err(SHAPE_ERROR.into())
    }
}

fn from_graph(model: Model) -> Result<Segmenter, String>
{
    if model.input_ids().len() != BATCH
    {
        return Err(SHAPE_ERROR.into());
    }
    geometry(&model.input_shape(INPUT).unwrap_or_default()).map(|(width, height)| Segmenter { model, width, height })
}

#[wasm_bindgen]
impl Segmenter
{
    #[wasm_bindgen(constructor)]
    pub fn new(weights: Vec<u8>) -> Result<Segmenter, String>
    {
        from_graph(Model::load(weights).map_err(|_| FORMAT_ERROR.to_owned())?)
    }

    #[wasm_bindgen(getter)]
    pub fn width(&self) -> usize
    {
        self.width
    }

    #[wasm_bindgen(getter)]
    pub fn height(&self) -> usize
    {
        self.height
    }

    pub fn predict(&self, rgba: &[u8], mode: u8, reflected: bool) -> Result<Vec<f32>, String>
    {
        if rgba.len() != self.height * self.width * RGBA
        {
            return Err(PIXEL_ERROR.into());
        }
        self.infer(&pixels::channels(rgba, self.width, mode, reflected)?).map(|mask| pixels::orient(mask, self.width, reflected))
    }
}

impl Segmenter
{
    fn infer(&self, rgb: &[f32]) -> Result<Vec<f32>, String>
    {
        self.output(self.model.run_one(ValueView::from_shape([BATCH, CHANNELS, self.height, self.width], rgb).map_err(|_| PIXEL_ERROR.to_owned())?.into(), None).map_err(|_| RUN_ERROR.to_owned())?)
    }

    fn output(&self, tensor: rten::Value) -> Result<Vec<f32>, String>
    {
        match tensor.into_shape_vec::<f32, 4>()
        {
            Ok(([BATCH, ONE_MASK, h, w], mask)) if [w, h] == [self.width, self.height] => Ok(mask),
            _ => Err(SHAPE_ERROR.into())
        }
    }
}

#[cfg(test)]
#[path = "../../../tests/unit/engine/tensor.rs"]
mod tensor;

#[cfg(test)]
#[path = "../../../tests/unit/engine/limits.rs"]
mod limits;
