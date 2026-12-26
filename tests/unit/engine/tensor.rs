#[test]
fn rejects_incomplete_tensor()
{
    assert_eq!(super::Segmenter::new(include_bytes!("../../support/onnx/mean.onnx").to_vec()).unwrap().infer(&[]).unwrap_err(), "pixels");
}
