"""
Coupe-circuit maison reproduisant la sémantique Resilience4j utilisée côté
Spring Boot (fenêtre glissante par nombre d'appels, taux d'échec, half-open
avec un nombre limité d'appels d'essai) — voir application.yml d'origine :

    sliding-window-size: 20
    failure-rate-threshold: 60
    wait-duration-in-open-state: 15s
    permitted-number-of-calls-in-half-open-state: 3

Comportement volontairement identique à l'original : TOUTE exception qui sort
de l'appel protégé compte comme un échec pour le taux, y compris les erreurs
« faute client » (ex. image invalide, 422) — aucune exclusion n'était
configurée côté Resilience4j non plus. C'est un choix de fidélité au
comportement existant, pas un choix idéal en soi.
"""

import threading
import time
from collections import deque
from enum import Enum
from typing import Callable, TypeVar

T = TypeVar("T")


class CircuitState(Enum):
    CLOSED = "closed"
    OPEN = "open"
    HALF_OPEN = "half_open"


class CircuitBreakerOpenError(Exception):
    """Levée quand le coupe-circuit refuse l'appel (état OPEN ou quota half-open dépassé)."""


class SlidingWindowCircuitBreaker:
    def __init__(
        self,
        sliding_window_size: int = 20,
        failure_rate_threshold: float = 0.60,
        wait_duration_open_state: float = 15.0,
        permitted_calls_half_open: int = 3,
    ):
        self._window: deque[bool] = deque(maxlen=sliding_window_size)
        self._threshold = failure_rate_threshold
        self._wait_duration = wait_duration_open_state
        self._permitted_half_open = permitted_calls_half_open
        self._state = CircuitState.CLOSED
        self._opened_at: float | None = None
        self._half_open_calls = 0
        self._half_open_results: list[bool] = []
        self._lock = threading.Lock()

    @property
    def state(self) -> CircuitState:
        return self._state

    def _failure_rate(self) -> float:
        if not self._window:
            return 0.0
        return sum(1 for ok in self._window if not ok) / len(self._window)

    def _record(self, success: bool) -> None:
        with self._lock:
            if self._state == CircuitState.HALF_OPEN:
                self._half_open_results.append(success)
                if len(self._half_open_results) >= self._permitted_half_open:
                    ok_rate = sum(self._half_open_results) / len(self._half_open_results)
                    if ok_rate >= (1 - self._threshold):
                        self._state = CircuitState.CLOSED
                        self._window.clear()
                    else:
                        self._state = CircuitState.OPEN
                        self._opened_at = time.monotonic()
                    self._half_open_results.clear()
                return

            self._window.append(success)
            # Comme Resilience4j (minimum-number-of-calls, par défaut plafonné
            # à sliding-window-size pour une fenêtre COUNT_BASED) : on n'évalue
            # le taux d'échec qu'une fois la fenêtre pleine, pour ne pas ouvrir
            # le circuit sur un tout petit échantillon (ex. 1 échec sur 1 appel).
            window_full = len(self._window) >= self._window.maxlen
            if window_full and not success and self._failure_rate() >= self._threshold:
                self._state = CircuitState.OPEN
                self._opened_at = time.monotonic()

    def _maybe_transition_to_half_open(self) -> None:
        with self._lock:
            if (
                self._state == CircuitState.OPEN
                and self._opened_at is not None
                and time.monotonic() - self._opened_at >= self._wait_duration
            ):
                self._state = CircuitState.HALF_OPEN
                self._half_open_calls = 0
                self._half_open_results.clear()

    def call(self, func: Callable[..., T], *args, **kwargs) -> T:
        self._maybe_transition_to_half_open()

        with self._lock:
            if self._state == CircuitState.OPEN:
                raise CircuitBreakerOpenError("prediction-api circuit breaker is open")
            if self._state == CircuitState.HALF_OPEN:
                if self._half_open_calls >= self._permitted_half_open:
                    raise CircuitBreakerOpenError(
                        "prediction-api half-open call quota exceeded"
                    )
                self._half_open_calls += 1

        try:
            result = func(*args, **kwargs)
        except Exception:
            self._record(success=False)
            raise
        else:
            self._record(success=True)
            return result

    def reset(self) -> None:
        """Utilitaire pour les tests : remet le coupe-circuit à l'état initial."""
        with self._lock:
            self._window.clear()
            self._state = CircuitState.CLOSED
            self._opened_at = None
            self._half_open_calls = 0
            self._half_open_results.clear()
