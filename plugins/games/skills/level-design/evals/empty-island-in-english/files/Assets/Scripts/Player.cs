using UnityEngine;

[RequireComponent(typeof(CharacterController))]
public class Player : MonoBehaviour
{
    public float speed = 6f;
    public float jumpSpeed = 5f;
    CharacterController body;
    float fall;

    void Awake() => body = GetComponent<CharacterController>();

    void Update()
    {
        if (body.isGrounded) fall = Input.GetButtonDown("Jump") ? jumpSpeed : -1f;
        else fall += Physics.gravity.y * Time.deltaTime;
        Vector3 walk = transform.right * Input.GetAxis("Horizontal")
            + transform.forward * Input.GetAxis("Vertical");
        body.Move((Vector3.ClampMagnitude(walk, 1f) * speed + Vector3.up * fall) * Time.deltaTime);
    }
}
