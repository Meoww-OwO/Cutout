use super::Segmenter;
use rten::Value;

const MEAN: &[u8] = include_bytes!("../../support/onnx/mean.onnx");

fn output(value: Value) -> Result<Vec<f32>, String>
{
    Segmenter::new(MEAN.to_vec()).unwrap().mask.extract(value)
}

#[test]
fn rejects_incomplete_tensor()
{
    assert_eq!(Segmenter::new(MEAN.to_vec()).unwrap().infer(&[]).unwrap_err(), "pixels");
}

#[test]
fn checks_output_type_and_each_extent()
{
    assert_eq!(output(Value::from_shape([1, 1, 2, 2], vec![0.0_f32; 4]).unwrap()).unwrap(), [0.0; 4]);
    assert_eq!(output(Value::from_shape([1, 1, 2, 2], vec![0_i32; 4]).unwrap()).unwrap_err(), "shape");
    assert_eq!(output(Value::from_shape([1, 2, 2], vec![0.0_f32; 4]).unwrap()).unwrap(), [0.0; 4]);
    assert_eq!(output(Value::from_shape([2, 1], vec![0.0_f32; 2]).unwrap()).unwrap(), [0.0; 2]);
    assert_eq!(output(Value::from_shape([1, 2, 1, 1], vec![1.0_f32, 0.0]).unwrap()).unwrap(), [1.0]);
    for shape in [[2, 1, 2, 2], [1, 1, 0, 1]]
    {
        assert_eq!(output(Value::from_shape(shape, vec![0.0_f32; shape.iter().product()]).unwrap()).unwrap_err(), "shape");
    }
}
