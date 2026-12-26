use super::{bounded, MAX_SIDE};

#[test]
fn checks_each_axis()
{
    assert_eq!(bounded([1, 3, 1, 1]).unwrap(), (1, 1));
    assert_eq!(bounded([1, 3, 1, MAX_SIDE]).unwrap(), (MAX_SIDE, 1));
    assert_eq!(bounded([1, 3, MAX_SIDE, 1]).unwrap(), (1, MAX_SIDE));
    for invalid in [[0, 3, 1, 1], [2, 3, 1, 1], [1, 4, 1, 1], [1, 3, 0, 1], [1, 3, 1, 0], [1, 3, MAX_SIDE + 1, 1], [1, 3, 1, MAX_SIDE + 1]]
    {
        assert_eq!(bounded(invalid).unwrap_err(), "shape");
    }
}
