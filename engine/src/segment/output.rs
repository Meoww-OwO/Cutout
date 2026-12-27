use std::cell::Cell;
use rten::Value;
use rten_tensor::prelude::*;
use super::BATCH;

const SHAPE_ERROR: &str = "shape";

#[derive(Default)]
pub struct Mask
{
    pub width: Cell<usize>,
    pub height: Cell<usize>,
    pub channel: usize,
    pub interleaved: bool
}

impl Mask
{
    pub fn extract(&self, tensor: Value) -> Result<Vec<f32>, String>
    {
        match tensor
        {
            Value::FloatTensor(values) => self.plane(values.shape().to_vec(), values.into_data()),
            _ => Err(SHAPE_ERROR.into())
        }
    }

    fn plane(&self, shape: Vec<usize>, values: Vec<f32>) -> Result<Vec<f32>, String>
    {
        match shape.as_slice()
        {
            [BATCH, h, w, channels] if self.interleaved => self.channel(*w, *h, *channels, values),
            [BATCH, channels, h, w] => self.channel(*w, *h, *channels, values),
            [BATCH, h, w] | [h, w] => self.channel(*w, *h, 1, values),
            _ => Err(SHAPE_ERROR.into())
        }
    }

    fn channel(&self, width: usize, height: usize, channels: usize, values: Vec<f32>) -> Result<Vec<f32>, String>
    {
        if values.is_empty() || self.channel >= channels
        {
            return Err(SHAPE_ERROR.into());
        }
        self.width.set(width);
        self.height.set(height);
        if channels == 1
        {
            return Ok(values);
        }
        if self.interleaved
        {
            return Ok(values.into_iter().skip(self.channel).step_by(channels).collect());
        }
        Ok(values.into_iter().skip(width * height * self.channel).take(width * height).collect())
    }
}
