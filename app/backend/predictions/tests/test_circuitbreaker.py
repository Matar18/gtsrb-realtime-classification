"""Tests du coupe-circuit maison (équivalent Resilience4j)."""

import time

import pytest

from predictions.circuitbreaker import (
    CircuitBreakerOpenError,
    CircuitState,
    SlidingWindowCircuitBreaker,
)


def _breaker(**overrides):
    params = dict(
        sliding_window_size=5,
        failure_rate_threshold=0.60,
        wait_duration_open_state=0.05,
        permitted_calls_half_open=2,
    )
    params.update(overrides)
    return SlidingWindowCircuitBreaker(**params)


def test_reste_ferme_sous_le_seuil():
    breaker = _breaker()
    ok = lambda: "ok"
    fail = lambda: (_ for _ in ()).throw(RuntimeError("panne"))

    breaker.call(ok)
    breaker.call(ok)
    with pytest.raises(RuntimeError):
        breaker.call(fail)

    assert breaker.state == CircuitState.CLOSED


def test_n_evalue_pas_le_taux_avant_fenetre_pleine():
    """Un seul échec sur un seul appel ne doit pas ouvrir le circuit
    (minimum-number-of-calls, comme Resilience4j)."""
    breaker = _breaker(sliding_window_size=5)
    fail = lambda: (_ for _ in ()).throw(RuntimeError("panne"))

    with pytest.raises(RuntimeError):
        breaker.call(fail)

    assert breaker.state == CircuitState.CLOSED


def test_ouvre_le_circuit_au_dela_du_seuil_fenetre_pleine():
    breaker = _breaker(sliding_window_size=5, failure_rate_threshold=0.60)
    ok = lambda: "ok"
    fail = lambda: (_ for _ in ()).throw(RuntimeError("panne"))

    for _ in range(2):
        breaker.call(ok)
    for _ in range(3):
        with pytest.raises(RuntimeError):
            breaker.call(fail)

    assert breaker.state == CircuitState.OPEN

    with pytest.raises(CircuitBreakerOpenError):
        breaker.call(ok)


def test_repasse_en_half_open_puis_ferme_si_les_essais_reussissent():
    breaker = _breaker(
        sliding_window_size=3, failure_rate_threshold=0.60,
        wait_duration_open_state=0.02, permitted_calls_half_open=2,
    )
    fail = lambda: (_ for _ in ()).throw(RuntimeError("panne"))
    ok = lambda: "ok"

    for _ in range(3):
        with pytest.raises(RuntimeError):
            breaker.call(fail)
    assert breaker.state == CircuitState.OPEN

    time.sleep(0.03)

    breaker.call(ok)
    breaker.call(ok)

    assert breaker.state == CircuitState.CLOSED
