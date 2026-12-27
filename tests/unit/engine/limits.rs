use super::bounded;

#[test]
fn checks_each_axis()
{
    assert_eq!(bounded([1, 3, 1, 1]).unwrap(), (1, 1));
    assert_eq!(bounded([1, 3, 1, 8193]).unwrap(), (8193, 1));
    assert_eq!(bounded([1, 3, 8193, 1]).unwrap(), (1, 8193));
    for invalid in [[0, 3, 1, 1], [2, 3, 1, 1], [1, 4, 1, 1], [1, 3, 0, 1], [1, 3, 1, 0], [1, 3, usize::MAX, 1], [1, 3, 1, usize::MAX]]
    {
        assert_eq!(bounded(invalid).unwrap_err(), "shape");
    }
}
