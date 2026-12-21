package com.eduadmit.platform.controller;

import com.eduadmit.platform.security.AuthPrincipal;
import com.eduadmit.platform.service.AssistantService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/assistant")
public class AssistantController {
    private final AssistantService assistantService;

    public AssistantController(AssistantService assistantService) {
        this.assistantService = assistantService;
    }

    @PostMapping("/ask")
    public ResponseEntity<?> ask(
        @AuthenticationPrincipal AuthPrincipal principal,
        @RequestBody Map<String, Object> body
    ) {
        String question = body != null && body.get("question") != null
            ? String.valueOf(body.get("question"))
            : "";
        if (question.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Please enter a question for the AI Admission Assistant."));
        }
        return ResponseEntity.ok(assistantService.answer(question, principal));
    }
}
