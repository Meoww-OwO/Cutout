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
    assert_eq!(Segmenter::new(include_bytes!("../../support/onnx/oversized.onnx").to_vec()).err().unwrap(), "shape");
    assert_eq!(Segmenter::new(include_bytes!("../../support/onnx/multi.onnx").to_vec()).err().unwrap(), "shape");
    assert_eq!(Segmenter::new(include_bytes!("../../support/onnx/rank.onnx").to_vec()).err().unwrap(), "shape");
}

#[test]
fn separates_bad_input_and_graph_errors()
{
    assert_eq!(network().predict(&[], UNIT, false).unwrap_err(), "pixels");
    assert_eq!(network().predict(&RGB, u8::MAX, false).unwrap_err(), "normalization");
    assert_eq!(Segmenter::new(include_bytes!("../../support/onnx/bad-output.onnx").to_vec()).unwrap().predict(&RGB, UNIT, false).unwrap_err(), "shape");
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
