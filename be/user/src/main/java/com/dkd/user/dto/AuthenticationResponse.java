package com.dkd.user.dto;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuthenticationResponse {
    String token;
    boolean authenticated;
    String fullName;
    String id;
    String avatar;
}
