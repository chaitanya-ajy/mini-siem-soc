def normalize_severity(severity: str) -> str:
    """Normalize severity levels."""
    severity = severity.lower().strip()
    if severity in ['info', 'information', 'normal']:
        return 'info'
    if severity in ['warning', 'warn']:
        return 'warning'
    if severity in ['high', 'high_severity']:
        return 'high'
    if severity in ['critical', 'crit', 'error']:
        return 'critical'
    return 'info'
