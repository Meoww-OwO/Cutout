use crate::{opacity, Segmenter};

const MEAN: &[u8] = include_bytes!("../../support/onnx/mean.onnx");
const RGB: [u8; 16] = [0, 0, 0, 255, 255, 255, 255, 255, 51, 51, 51, 10, 204, 204, 204, 255];
const IMAGE_NET: u8 = 0;
const UNIT: u8 = 1;
const SIGNED: u8 = 2;

fn network() -> Segmenter
{
    Segmenter::new(MEAN.into()).unwrap()
}

#[test]
fn accepts_fixed_and_symbolic_input()
{
    assert_eq!(network().width(), 2);
    assert_eq!(network().height(), 2);
    assert_eq!(Segmenter::new(include_bytes!("../../support/onnx/symbolic.onnx").to_vec()).unwrap().height(), 320);
}

#[test]
fn rejects_invalid_weights()
{
    assert_eq!(Segmenter::new(Vec::new()).err().unwrap(), "onnx");
    assert_eq!(Segmenter::new(include_bytes!("../../support/onnx/oversized.onnx").to_vec()).unwrap().height(), 1025);
    assert_eq!(Segmenter::new(include_bytes!("../../support/onnx/multi.onnx").to_vec()).unwrap().predict(&RGB, UNIT, false).unwrap_err(), "args");
    assert_eq!(Segmenter::new(include_bytes!("../../support/onnx/rank.onnx").to_vec()).err().unwrap(), "shape");
}

#[test]
fn separates_bad_input_and_graph_errors()
{
    assert_eq!(network().predict(&[], UNIT, false).unwrap_err(), "pixels");
    assert_eq!(network().predict(&RGB, u8::MAX, false).unwrap_err(), "normalization");
    assert_eq!(Segmenter::new(include_bytes!("../../support/onnx/bad-output.onnx").to_vec()).unwrap().predict(&RGB, UNIT, false).unwrap().len(), 4);
    assert_eq!(Segmenter::new(include_bytes!("../../support/onnx/bad-run.onnx").to_vec()).unwrap().predict(&RGB, UNIT, false).unwrap_err(), "inference");
}

#[test]
fn preserves_layout_and_color_scale()
{
    assert_eq!(network().predict(&RGB, UNIT, false).unwrap(), network().predict(&RGB, UNIT, true).unwrap());
    assert_eq!(network().predict(&RGB, SIGNED, true).unwrap()[0], -1.0);
    assert_eq!(network().predict(&RGB, UNIT, true).unwrap()[1], 1.0);
    assert!(network().predict(&[0; 16], IMAGE_NET, false).unwrap().iter().all(|value| value.is_finite()));
    assert_eq!(opacity(network().predict(&RGB, IMAGE_NET, false).unwrap(), &[], 50, 100).unwrap(), [0, 255, 51, 204]);
}

#[test]
fn normalizes_valid_ensembles()
{
    assert_eq!(opacity(vec![0.2, 0.4, 0.6], &[0.1, 0.3, 0.5], 50, 100).unwrap(), [0, 128, 255]);
    assert_eq!(opacity(vec![0.75], &[], 50, 100).unwrap(), [191]);
    assert_eq!(opacity(vec![0.51], &[], 50, 0).unwrap(), [255]);
    assert_eq!(opacity(vec![0.53], &[], 70, 10).unwrap(), [0]);
    assert_eq!(opacity(vec![f32::NAN], &[], 50, 10).unwrap_err(), "mask");
    assert_eq!(opacity(vec![], &[0.5], 50, 10).unwrap_err(), "mask");
}

const ARGS: &[u8] = include_bytes!("../../support/onnx/args.onnx");
const CUSTOM: u8 = 3;

fn exercise(mut engine: Segmenter)
{
    assert_eq!(engine.colors(false, &[0.0; 2], &[1.0; 3]).unwrap_err(), "normalization");
    assert_eq!(engine.colors(false, &[0.0; 3], &[0.0; 3]).unwrap_err(), "normalization");
    engine.colors(true, &[0.0; 3], &[0.5; 3]).unwrap();
    assert_eq!(engine.floats("gain", &[1], vec![]).unwrap_err(), "args");
    assert_eq!(engine.integers("index", &[], vec![]).unwrap_err(), "args");
    assert_eq!(engine.floats("photo", &[], vec![1.0]).unwrap_err(), "args");
    assert_eq!(engine.floats("result", &[], vec![1.0]).unwrap_err(), "args");
    assert_eq!(engine.floats("missing", &[], vec![1.0]).unwrap_err(), "args");
    engine.floats("gain", &[1], vec![2.0]).unwrap();
    assert_eq!(engine.floats("gain", &[1], vec![2.0]).unwrap_err(), "args");
    engine.integers("index", &[], vec![3]).unwrap();
    engine.select(1, 0, true);
    assert_eq!(engine.predict(&[0, 0, 255, 255].repeat(4), CUSTOM, true).unwrap(), [7.0; 4]);
    assert_eq!((engine.mask_width(), engine.mask_height()), (2, 2));
    engine.select(0, 2, true);
    assert_eq!(engine.predict(&[0, 0, 255, 255].repeat(4), CUSTOM, false).unwrap(), [0.0; 4]);
    engine.select(0, 3, true);
    assert_eq!(engine.predict(&RGB, UNIT, false).unwrap_err(), "shape");
    engine.select(2, 0, true);
    assert_eq!(engine.predict(&RGB, UNIT, false).unwrap_err(), "shape");
}

#[test]
fn selects_non_default_input_layout_channels_and_named_tensors()
{
    exercise(Segmenter::open(ARGS.to_vec(), 1, 2, 2, true).unwrap());
    assert_eq!(Segmenter::open(include_bytes!("../../support/onnx/symbolic.onnx").to_vec(), 0, 4, 5, false).unwrap().predict(&[0; 80], UNIT, true).unwrap().len(), 20);
    assert_eq!(Segmenter::open(ARGS.to_vec(), 9, 2, 2, true).err().unwrap(), "shape");
}

#[test]
fn respects_probabilities_and_logits_without_stretching()
{
    assert_eq!(crate::absolute(vec![-1.0, 0.2, 0.6, 2.0], &[], 50, 100, false).unwrap(), [0, 51, 153, 255]);
    assert_eq!(crate::absolute(vec![1.0], &[-1.0], 50, 100, true).unwrap(), [128]);
    assert_eq!(crate::absolute(vec![f32::NAN], &[], 50, 100, true).unwrap_err(), "mask");
    assert_eq!(crate::absolute(vec![], &[0.0], 50, 100, false).unwrap_err(), "mask");
}
