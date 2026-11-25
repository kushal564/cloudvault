package com.cloudvault.common.exception;

public class QuotaExceededException extends ApiException {
    public QuotaExceededException(String message) {
        super(message);
    }
}
