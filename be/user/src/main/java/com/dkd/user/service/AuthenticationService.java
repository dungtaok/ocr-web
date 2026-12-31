package com.dkd.user.service;


import com.dkd.user.dto.*;
import com.dkd.user.entity.InvalidatedToken;
import com.dkd.user.entity.User;
import com.dkd.user.repo.InvalidatedTokenRepository;
import com.dkd.user.repo.UserRepository;
import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.text.ParseException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.UUID;

@Slf4j
@Service
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@RequiredArgsConstructor
public class AuthenticationService {
    InvalidatedTokenRepository invalidatedTokenRepository;
    UserRepository userRepository;
    PasswordEncoder passwordEncoder;

    @NonFinal
    @Value("${jwt.signerKey}")
    protected String SIGNER_KEY;

    @NonFinal
    @Value("${jwt.valid-duration}")
    protected Long VALID_DURATION;

    @NonFinal
    @Value("${jwt.refreshable-duration}")
    protected Long REFRESHABLE_DURATION;


    // kiểm tra xem jwt có còn hợp lệ không
    public IntrospectResponse introspect(IntrospectRequest introspectRequest) throws ParseException{
        String token = introspectRequest.getToken();
        boolean isValid = true;
        try{
            verifyToken(token, false);
        }catch (Exception e){
            isValid = false;
        }

        return IntrospectResponse.builder()
                .isValid(isValid) // true nếu chữ kí hợp lệ & còn hạn
                .build();
    }

    public AuthenticationResponse authenticate(AuthenticationRequest authenticationRequest){
        User user = userRepository.findByUsername(authenticationRequest.getUsername())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User không tồn tại!"));

        boolean isAuthenticated = passwordEncoder.matches(authenticationRequest.getPassword(), user.getPassword());

        if(!isAuthenticated){
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }

        var token = generateToken(user);

        return AuthenticationResponse.builder()
                .token(token)
                .authenticated(true)
                .fullName(user.getFullname())
                .id(user.getId())
                .avatar(user.getAvatar())
                .build();
    }

    public void logout(LogoutRequest request) {
        try{
            // cần tiêu hủy hoàn toàn token -> không dùng được để authenticate và không dùng được để refresh
            var signToken = verifyToken(request.getToken(), true);

            String jit = signToken.getJWTClaimsSet().getJWTID();
            Date expiryTime = signToken.getJWTClaimsSet().getExpirationTime();

            invalidatedTokenRepository.save(InvalidatedToken.builder()
                            .id(jit)
                            .expiryTime(expiryTime)
                            .build());
        }catch (Exception e){
            log.info("Token already expires");
        }
    }

    public AuthenticationResponse refreshToken(RefreshTokenRequest request) throws ParseException, JOSEException {
        var signJwt = verifyToken(request.getToken(), true);

        String jit = signJwt.getJWTClaimsSet().getJWTID();
        Date expiryTime = signJwt.getJWTClaimsSet().getExpirationTime();

        InvalidatedToken invalidatedToken = InvalidatedToken.builder()
                .id(jit)
                .expiryTime(expiryTime)
                .build();
        invalidatedTokenRepository.save(invalidatedToken);

        String username = signJwt.getJWTClaimsSet().getSubject();
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "username is not existed!"));

        var token = generateToken(user);

        return AuthenticationResponse.builder()
                .token(token)
                .authenticated(true)
                .build();
    }

    private SignedJWT verifyToken(String token, boolean isRefresh) throws JOSEException, ParseException {
        JWSVerifier verifier = new MACVerifier(SIGNER_KEY.getBytes()); // tạo verifier để xác minh chữ kí của token

        SignedJWT signedJWT = SignedJWT.parse(token);//parse

        Date expiryTime = isRefresh ? // nếu là dùng để refresh thì phải kiếm tra thời hạn có thể refresh token
                new Date(signedJWT.getJWTClaimsSet().getIssueTime()
                        .toInstant().plus(REFRESHABLE_DURATION, ChronoUnit.SECONDS).toEpochMilli())
                : signedJWT.getJWTClaimsSet().getExpirationTime(); // lấy thời gian hết hạn

        var verified = signedJWT.verify(verifier); // kiểm tra chữ kí

        if(! (verified && ( expiryTime.after(new Date()) ) ) ){ // nếu chữ kí oke và còn hạn token
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }

        if(invalidatedTokenRepository.existsById(signedJWT.getJWTClaimsSet().getJWTID())){
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Token is validated!");
        }

        return signedJWT;
    }

    // Sinh token
    private String generateToken(User user){
        JWSHeader header = new JWSHeader(JWSAlgorithm.HS256);

        JWTClaimsSet jwtClaimsSet = new JWTClaimsSet.Builder()  // các trường data trong payload là các claim
                .subject(user.getUsername()) // trường dữ liệu
                .issuer(user.getUsername()) // người thực hiện
                .issueTime(new Date()) // thời gian thực hiện
                .expirationTime(new Date( // thời gian hết hạn
                        Instant.now().plus(VALID_DURATION, ChronoUnit.SECONDS).toEpochMilli()
                ))
                .jwtID(UUID.randomUUID().toString()) //sử dụng để xác định jwt nào đã logout
//                .claim("scope", buildScope(user)) // không chia quyền
                .build();

        Payload payload = new Payload(jwtClaimsSet.toJSONObject());

        JWSObject jwsObject = new JWSObject(header, payload); // token thô chưa có kí

        try {
            jwsObject.sign(new MACSigner(SIGNER_KEY.getBytes())); // kí token + secret_key
            return jwsObject.serialize();
        } catch (JOSEException e) {
            log.error("Cannot create token", e);
            throw new RuntimeException(e);
        }
    }

//
//    private String buildScope(User user){
//        StringJoiner stringJoiner = new StringJoiner(" ");
//
//        if (!CollectionUtils.isEmpty(user.getRoles()))
//            user.getRoles().forEach(role -> {
//                stringJoiner.add("ROLE_" + role.getName());
//                if (!CollectionUtils.isEmpty(role.getPermissions()))
//                    role.getPermissions()
//                            .forEach(permission -> stringJoiner.add(permission.getName()));
//            });
//
//        return stringJoiner.toString();
//    }


}
