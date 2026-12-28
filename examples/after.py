def label_count(n):
    """Format an integer count; reject negative values."""
    if n < 0:
        raise ValueError("count must be nonnegative")
    return f"count={n}"
