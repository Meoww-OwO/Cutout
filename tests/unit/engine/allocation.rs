#[test]
fn rejects_capacity_overflow()
{
    assert_eq!(super::allocate(Vec::new(), usize::MAX).unwrap_err(), "memory");
}
