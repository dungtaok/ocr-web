package com.dkd.user.controller;

import com.dkd.user.dto.*;
import com.dkd.user.service.AuthenticationService;
import com.nimbusds.jose.JOSEException;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.text.ParseException;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@FieldDefaults(makeFinal = true, level = AccessLevel.PRIVATE)
@CrossOrigin(origins = "*")
public class AuthenticationController {

    AuthenticationService authenticationService;

    @Transactional(readOnly = true)
    @PostMapping("/login") // sinh token
    AuthenticationResponse login(@RequestBody AuthenticationRequest authenticationRequest){
            return authenticationService.authenticate(authenticationRequest);
    }

    @PostMapping("/token") // sinh token
    AuthenticationResponse authenticate(@RequestBody AuthenticationRequest authenticationRequest){
        return authenticationService.authenticate(authenticationRequest);
    }

    @PostMapping("/introspect")
    IntrospectResponse authenticate(@RequestBody IntrospectRequest request)
            throws ParseException, JOSEException {
        return authenticationService.introspect(request);
    }

    @PostMapping("/logout")
    void logout(@RequestBody LogoutRequest request) throws ParseException, JOSEException {
        authenticationService.logout(request);
    }

    @PostMapping("/refresh") // sinh token
    AuthenticationResponse refreshToken(@RequestBody RefreshTokenRequest request)
            throws ParseException, JOSEException {
        return authenticationService.refreshToken(request);
    }

}
