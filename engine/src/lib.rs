#![forbid(unsafe_code)]

mod segment;

pub use segment::graph::Segmenter;
pub use segment::matte::{opacity, absolute};

#[cfg(test)]
#[path = "../../tests/unit/engine/network.rs"]
mod network;
