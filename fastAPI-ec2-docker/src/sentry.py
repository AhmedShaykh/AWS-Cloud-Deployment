from functools import wraps;
import sentry_sdk;

def captureError(func):

    @wraps(func)
    def wrapper(*args, **kwargs):

        try:
            return func(*args, **kwargs);

        except Exception as e:

            sentry_sdk.capture_exception();

            sentry_sdk.flush(timeout=2);
            
            raise;

    return wrapper;