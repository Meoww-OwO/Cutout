use rten::{Dimension, Model, NodeId, Value, ValueOrView, ValueView};
use wasm_bindgen::prelude::wasm_bindgen;
use super::{BATCH, CHANNELS, DEFAULT_SIDE, RGBA, output::Mask, pixels::Transform};

const FORMAT_ERROR: &str = "onnx";
const SHAPE_ERROR: &str = "shape";
const PIXEL_ERROR: &str = "pixels";
const RUN_ERROR: &str = "inference";
const ARG_ERROR: &str = "args";
const FIRST: usize = 0;

#[wasm_bindgen]
pub struct Segmenter
{
    model: Model,
    image: usize,
    width: usize,
    height: usize,
    output: usize,
    mask: Mask,
    transform: Transform,
    extra: Vec<(NodeId, Value)>
}

fn dimension(size: &Dimension, fallback: usize) -> usize
{
    match size
    {
        Dimension::Fixed(value) => *value,
        Dimension::Symbolic(_) => fallback
    }
}

fn geometry(shape: &[Dimension], width: usize, height: usize, interleaved: bool) -> Result<(usize, usize), String>
{
    match shape
    {
        [batch, h, w, channels] if interleaved => bounded([dimension(batch, BATCH), dimension(channels, CHANNELS), dimension(h, height), dimension(w, width)]),
        [batch, channels, h, w] => bounded([dimension(batch, BATCH), dimension(channels, CHANNELS), dimension(h, height), dimension(w, width)]),
        _ => Err(SHAPE_ERROR.into())
    }
}

fn bounded(shape: [usize; 4]) -> Result<(usize, usize), String>
{
    match shape
    {
        [BATCH, CHANNELS, height @ 1..=usize::MAX, width @ 1..=usize::MAX] if width <= isize::MAX as usize / std::mem::size_of::<f32>() / CHANNELS / height => Ok((width, height)),
        _ => Err(SHAPE_ERROR.into())
    }
}

fn from_graph(model: Model, image: usize, width: usize, height: usize, interleaved: bool) -> Result<Segmenter, String>
{
    geometry(&model.input_shape(image).unwrap_or_default(), width, height, interleaved).map(|(width, height)| Segmenter { model, image, width, height, output: FIRST, mask: Mask::default(), transform: Transform::new(interleaved), extra: Vec::new() })
}

#[wasm_bindgen]
impl Segmenter
{
    #[wasm_bindgen(constructor)]
    pub fn new(weights: Vec<u8>) -> Result<Segmenter, String>
    {
        Self::open(weights, FIRST, DEFAULT_SIDE, DEFAULT_SIDE, false)
    }

    pub fn open(weights: Vec<u8>, image: usize, width: usize, height: usize, interleaved: bool) -> Result<Segmenter, String>
    {
        from_graph(Model::load(weights).map_err(|_| FORMAT_ERROR.to_owned())?, image, width, height, interleaved)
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

    #[wasm_bindgen(getter)]
    pub fn mask_width(&self) -> usize
    {
        self.mask.width.get()
    }

    #[wasm_bindgen(getter)]
    pub fn mask_height(&self) -> usize
    {
        self.mask.height.get()
    }

    pub fn select(&mut self, output: usize, channel: usize, interleaved: bool)
    {
        self.output = output;
        self.mask.channel = channel;
        self.mask.interleaved = interleaved;
    }

    pub fn colors(&mut self, bgr: bool, mean: &[f32], deviation: &[f32]) -> Result<(), String>
    {
        self.transform.configure(bgr, mean, deviation)
    }

    pub fn floats(&mut self, name: &str, shape: &[u32], values: Vec<f32>) -> Result<(), String>
    {
        self.bind(name, Value::from_shape(dimensions(shape), values).map_err(|_| ARG_ERROR.to_owned())?)
    }

    pub fn integers(&mut self, name: &str, shape: &[u32], values: Vec<i32>) -> Result<(), String>
    {
        self.bind(name, Value::from_shape(dimensions(shape), values).map_err(|_| ARG_ERROR.to_owned())?)
    }

    pub fn predict(&self, rgba: &[u8], mode: u8, reflected: bool) -> Result<Vec<f32>, String>
    {
        if rgba.len() != self.height * self.width * RGBA
        {
            return Err(PIXEL_ERROR.into());
        }
        self.infer(&self.transform.channels(rgba, self.width, mode, reflected)?).map(|mask| super::pixels::orient(mask, self.mask_width(), reflected))
    }
}

fn dimensions(shape: &[u32]) -> Vec<usize>
{
    shape.iter().map(|axis| *axis as usize).collect()
}

impl Segmenter
{
    fn bind(&mut self, name: &str, value: Value) -> Result<(), String>
    {
        match self.model.find_node(name)
        {
            Some(id) if self.model.input_ids().contains(&id) && id != self.model.input_ids()[self.image] && self.extra.iter().all(|(key, _)| *key != id) =>
            {
                self.extra.push((id, value));
                Ok(())
            }
            _ => Err(ARG_ERROR.into())
        }
    }

    fn inputs<'a>(&'a self, view: ValueView<'a>) -> Vec<(NodeId, ValueOrView<'a>)>
    {
        std::iter::once((self.model.input_ids()[self.image], view.into())).chain(self.extra.iter().map(|(id, value)| (*id, value.into()))).collect()
    }

    fn infer(&self, rgb: &[f32]) -> Result<Vec<f32>, String>
    {
        if self.extra.len() + 1 != self.model.input_ids().len()
        {
            return Err(ARG_ERROR.into());
        }
        self.run(ValueView::from_shape(self.transform.layout(self.width, self.height), rgb).map_err(|_| PIXEL_ERROR.to_owned())?)
    }

    fn run(&self, view: ValueView<'_>) -> Result<Vec<f32>, String>
    {
        self.model.run_n(self.inputs(view), [*self.model.output_ids().get(self.output).ok_or(SHAPE_ERROR)?], None).map_err(|_| RUN_ERROR.to_owned()).and_then(|[output]| self.mask.extract(output))
    }
}

#[cfg(test)]
#[path = "../../../tests/unit/engine/tensor.rs"]
mod tensor;

#[cfg(test)]
#[path = "../../../tests/unit/engine/limits.rs"]
mod limits;
